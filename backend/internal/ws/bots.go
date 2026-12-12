package ws

import (
	"context"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/sras1599/wordit/backend/internal/bot"
	"github.com/sras1599/wordit/backend/internal/game"
	"github.com/sras1599/wordit/backend/internal/room"
)

const botDiscardMargin = 2 * time.Second

type botMatch struct {
	id     uint64
	cancel context.CancelFunc
	wake   []chan struct{}
}

// Bot lifecycle methods run within the same room lock as gameplay events.
func (h *Hub) startBotMatch(state *room.GameState) {
	if state.RoomMode() != room.ModeBot || state.Recovery.PausedAt != 0 || state.Phase != room.GamePhasePlaying || h.botIndex == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if old := h.botMatches[state.RoomCode]; old != nil {
		if old.id == state.MatchID {
			return
		}
		old.cancel()
	}
	ctx, cancel := context.WithCancel(context.Background())
	match := &botMatch{id: state.MatchID, cancel: cancel}
	h.botMatches[state.RoomCode] = match
	for _, player := range state.Players {
		if !player.IsBot {
			continue
		}
		wake := make(chan struct{}, 1)
		match.wake = append(match.wake, wake)
		go h.runBot(ctx, state.RoomCode, match.id, player.ID, player.BotDifficulty, wake)
	}
}

func (h *Hub) stopBotMatch(roomCode string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if match := h.botMatches[roomCode]; match != nil {
		delete(h.botMatches, roomCode)
		match.cancel()
	}
}

func (h *Hub) wakeBots(roomCode string) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	if match := h.botMatches[roomCode]; match != nil {
		for _, wake := range match.wake {
			select {
			case wake <- struct{}{}:
			default:
			}
		}
	}
}

type botSnapshot struct {
	view           bot.View
	matchID        uint64
	revision       uint64
	turnSequence   uint64
	activePlayerID string
	phase          room.TurnPhase
	deadline       time.Time
}

func readBotSnapshot(state *room.GameState, playerID string) (botSnapshot, bool) {
	player, err := state.GetPlayer(playerID)
	if err != nil || !player.IsBot || state.Recovery.PausedAt != 0 || state.Phase != room.GamePhasePlaying {
		return botSnapshot{}, false
	}
	snapshot := botSnapshot{
		matchID: state.MatchID, revision: player.BoardRevision,
		turnSequence: state.Turn.Sequence, activePlayerID: state.Turn.CurrentPlayerID,
		phase: state.Turn.Phase, deadline: time.UnixMilli(state.Turn.EndsAtUnixMs),
		view: bot.View{
			Hand: player.Hand, Board: player.WordBoard, WordLengths: state.Variation.WordLengths,
			DrawPileCount: state.DrawPileCount, DiscardTop: state.DiscardPileTop,
		},
	}
	for _, opponent := range state.Players {
		if opponent.ID != playerID {
			snapshot.view.OpponentBoards = append(snapshot.view.OpponentBoards, opponent.WordBoard)
		}
	}
	return snapshot, true
}

func (h *Hub) botSnapshot(roomCode, playerID string, matchID uint64) (botSnapshot, bool, error) {
	defer h.lockRoom(roomCode)()
	state, err := h.store.Get(roomCode)
	if errors.Is(err, room.ErrRoomNotFound) {
		h.stopBotMatch(roomCode)
		h.stopTurnTimer(roomCode)
		return botSnapshot{}, false, nil
	}
	if err != nil {
		return botSnapshot{}, false, err
	}
	if state.MatchID != matchID {
		return botSnapshot{}, false, nil
	}
	snapshot, ok := readBotSnapshot(state, playerID)
	return snapshot, ok, nil
}

type botSchedule struct {
	turn      uint64
	drawAt    time.Time
	moveAt    time.Time
	discardAt time.Time
	plan      bot.Plan
	planned   bool
	owned     string
}

func (h *Hub) runBot(ctx context.Context, roomCode string, matchID uint64, playerID string, difficulty room.BotDifficulty, wake <-chan struct{}) {
	pacing := bot.Delays(difficulty)
	schedule := botSchedule{}
	for ctx.Err() == nil {
		snapshot, ok, err := h.botSnapshot(roomCode, playerID, matchID)
		if err == nil && !ok {
			return
		}
		delay := time.Second
		if err == nil {
			delay = h.playBotStep(ctx, roomCode, playerID, difficulty, snapshot, pacing, &schedule)
		}
		timer := time.NewTimer(max(delay, 25*time.Millisecond))
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-wake:
			timer.Stop()
		case <-timer.C:
		}
	}
}

func (h *Hub) playBotStep(ctx context.Context, roomCode, playerID string, difficulty room.BotDifficulty, snapshot botSnapshot, pacing bot.Pacing, schedule *botSchedule) time.Duration {
	owned := ownedCards(snapshot.view)
	if schedule.owned != owned {
		schedule.owned = owned
		schedule.planned = false
		schedule.plan = bot.Plan{}
	}
	now := h.now()
	active := snapshot.activePlayerID == playerID
	if !now.Before(snapshot.deadline) {
		return 200 * time.Millisecond
	}
	if schedule.turn != snapshot.turnSequence {
		schedule.turn = snapshot.turnSequence
		if active {
			schedule.drawAt = now.Add(pacing.Draw.Jitter())
			schedule.discardAt = time.Time{}
			schedule.moveAt = now.Add(pacing.PlacementDelay(true, false))
		} else {
			firstMoveAt := now.Add(pacing.OutOfTurn.Jitter())
			if schedule.moveAt.Before(firstMoveAt) {
				schedule.moveAt = firstMoveAt
			}
		}
	}
	if active && snapshot.phase == room.TurnPhaseDraw && (snapshot.view.DrawPileCount > 0 || snapshot.view.DiscardTop != nil) {
		if now.Before(schedule.drawAt) {
			return schedule.drawAt.Sub(now)
		}
		source := h.botIndex.DrawSource(ctx, difficulty, snapshot.view)
		if source != "" && h.botDraw(ctx, roomCode, playerID, snapshot, source) {
			schedule.planned = false
			schedule.discardAt = time.Time{}
			schedule.moveAt = h.now().Add(pacing.PlacementDelay(true, false))
		}
		return 25 * time.Millisecond
	}

	arranging := active && snapshot.phase == room.TurnPhaseArrange
	remaining := snapshot.deadline.Sub(now)
	urgent := arranging && remaining <= botDiscardMargin
	if !urgent && now.Before(schedule.moveAt) {
		delay := schedule.moveAt.Sub(now)
		if arranging {
			delay = min(delay, remaining-botDiscardMargin)
		}
		return delay
	}

	if !schedule.planned && !urgent {
		schedule.plan = h.botIndex.Plan(ctx, difficulty, snapshot.view)
		schedule.planned = true
	}
	placement, hasMove := schedule.plan.NextPlacement(difficulty, snapshot.view)
	if hasMove && (!urgent || !now.Before(schedule.moveAt) && !placement.Unplace && h.botIndex.WinsAfter(snapshot.view, placement)) {
		rowComplete, applied := h.botPlace(ctx, roomCode, playerID, snapshot, placement)
		if applied {
			schedule.moveAt = h.now().Add(pacing.PlacementDelay(active, rowComplete))
			if rowComplete && difficulty == room.BotMedium {
				// The next plan must reserve all cards in the newly completed row.
				schedule.planned = false
			}
		}
		return 25 * time.Millisecond
	}

	if arranging {
		if schedule.discardAt.IsZero() {
			schedule.discardAt = now.Add(pacing.Discard.Jitter())
		}
		if !urgent && now.Before(schedule.discardAt) {
			return min(schedule.discardAt.Sub(now), remaining-botDiscardMargin)
		}
		cardID := h.botIndex.Discard(ctx, difficulty, snapshot.view, schedule.plan, urgent)
		if cardID != "" && h.botDiscard(ctx, roomCode, playerID, snapshot, cardID) {
			schedule.planned = false
			schedule.plan = bot.Plan{}
			schedule.discardAt = time.Time{}
		}
		return 200 * time.Millisecond
	}

	// A settled plan stays in place until the next draw or discard.
	return pacing.OutOfTurn.Jitter()
}

func ownedCards(view bot.View) string {
	ids := make([]string, 0, len(view.Hand))
	for _, card := range view.Hand {
		ids = append(ids, card.ID)
	}
	for _, row := range view.Board.Rows {
		for _, slot := range row.Slots {
			if slot.Card != nil {
				ids = append(ids, slot.Card.ID)
			}
		}
	}
	slices.Sort(ids)
	return strings.Join(ids, ",")
}

func botActionGuard(ctx context.Context, snapshot botSnapshot, playerID string) func(*room.GameState) error {
	return func(state *room.GameState) error {
		if ctx.Err() != nil || state.MatchID != snapshot.matchID || state.Recovery.PausedAt != 0 || state.Phase != room.GamePhasePlaying ||
			state.Turn.Sequence != snapshot.turnSequence || state.Turn.Phase != snapshot.phase ||
			state.Turn.CurrentPlayerID != snapshot.activePlayerID {
			return game.ErrInvalidPhase
		}
		player, err := state.GetPlayer(playerID)
		if err != nil || !player.IsBot || player.BoardRevision != snapshot.revision {
			return game.ErrInvalidPhase
		}
		return nil
	}
}

func (h *Hub) botDraw(ctx context.Context, roomCode, playerID string, snapshot botSnapshot, source string) bool {
	defer h.lockRoom(roomCode)()
	state, drawn, ok := h.drawCard(nil, roomCode, playerID, drawCardRequest{Source: source}, botActionGuard(ctx, snapshot, playerID))
	if ok {
		h.broadcastCardDrawn(&state, playerID, source, drawn)
	}
	return ok
}

func (h *Hub) botPlace(ctx context.Context, roomCode, playerID string, snapshot botSnapshot, move bot.Placement) (bool, bool) {
	wins := !move.Unplace && h.botIndex.WinsAfter(snapshot.view, move)
	defer h.lockRoom(roomCode)()
	if snapshot.activePlayerID == playerID && snapshot.phase == room.TurnPhaseArrange &&
		snapshot.deadline.Sub(h.now()) <= botDiscardMargin && !wins {
		return false, false
	}
	guard := botActionGuard(ctx, snapshot, playerID)
	if move.Unplace {
		req := unplaceCardRequest{RowIndex: move.Row, SlotIndex: move.Slot}
		state, update, ok := h.unplaceCard(nil, roomCode, playerID, req, guard)
		if ok {
			h.broadcastBoardUpdated(&state, playerID, "", update)
		}
		return false, ok
	}
	req := placeCardRequest{CardID: move.CardID, RowIndex: move.Row, SlotIndex: move.Slot}
	state, result, ok := h.placeCard(nil, roomCode, playerID, req, guard)
	if !ok {
		return false, false
	}
	h.afterPlaceCard(roomCode, playerID, &state, result)
	return result.board.Rows[move.Row].IsComplete, true
}

func (h *Hub) botDiscard(ctx context.Context, roomCode, playerID string, snapshot botSnapshot, cardID string) bool {
	defer h.lockRoom(roomCode)()
	state, result, ok := h.discardCard(nil, roomCode, playerID, discardCardRequest{CardID: cardID}, botActionGuard(ctx, snapshot, playerID))
	if ok {
		h.afterDiscardCard(roomCode, playerID, &state, result)
	}
	return ok
}
