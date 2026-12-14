// This file contains shared WebSocket error, payload, and response helpers.
package ws

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/sras1599/wordit/backend/config"
	"github.com/sras1599/wordit/backend/internal/game"
	"github.com/sras1599/wordit/backend/internal/room"
)

type errorCodeMapping struct {
	err  error
	code string
}

var gameErrorCodes = []errorCodeMapping{
	{room.ErrRoomNotFound, "ROOM_NOT_FOUND"},
	{game.ErrNotYourTurn, "NOT_YOUR_TURN"},
	{game.ErrInvalidPhase, "INVALID_PHASE"},
	{game.ErrEmptyDeck, "EMPTY_DECK"},
	{game.ErrInvalidCard, "INVALID_CARD"},
	{game.ErrInvalidSlot, "INVALID_SLOT"},
	{game.ErrTurnExpired, "TURN_EXPIRED"},
}

var roomErrorCodes = []errorCodeMapping{
	{room.ErrPlayerNotFound, "PLAYER_NOT_FOUND"},
	{room.ErrNotHost, "FORBIDDEN"},
	{room.ErrBotRoomRequired, "INVALID_ROOM_MODE"},
	{room.ErrInvalidBotDifficulty, "INVALID_BOT_DIFFICULTY"},
	{room.ErrBotNotFound, "BOT_NOT_FOUND"},
	{room.ErrGameNotFinished, "INVALID_PHASE"},
	{room.ErrGameAlreadyStarted, "INVALID_PHASE"},
	{room.ErrRoomNotFound, "ROOM_NOT_FOUND"},
	{room.ErrNotEnoughPlayers, "NOT_ENOUGH_PLAYERS"},
	{room.ErrPlayersOffline, "PLAYERS_OFFLINE"},
	{room.ErrInvalidWordLengths, "INVALID_WORD_LENGTHS"},
	{room.ErrNotEnoughCards, "NOT_ENOUGH_CARDS"},
}

// sendErr sends a standardised game:error message to the client.
func sendErr(c *client, code, message string) {
	sendErrWithAction(c, code, message, "")
}

// sendErrWithAction includes correlation only when the failed request supplied it.
func sendErrWithAction(c *client, code, message, clientActionID string) {
	if c != nil {
		c.send("game:error", buildGameErrorPayload(code, message, clientActionID))
	}
}

func buildGameErrorPayload(code, message, clientActionID string) gameErrorPayload {
	return gameErrorPayload{Code: code, Message: message, ClientActionID: clientActionID}
}

// decodePayload unmarshals raw JSON into v. On failure it sends an
// INVALID_PAYLOAD game:error to c and returns false.
func decodePayload(c *client, raw json.RawMessage, v any) bool {
	if err := json.Unmarshal(raw, v); err != nil {
		sendErr(c, "INVALID_PAYLOAD", "invalid payload")
		return false
	}
	return true
}

// decodeActionPayload preserves an action id from a structurally readable
// payload when the rest of the request cannot be decoded.
func decodeActionPayload(c *client, raw json.RawMessage, v any) bool {
	if err := json.Unmarshal(raw, v); err != nil {
		var correlation struct {
			ClientActionID string `json:"clientActionId"`
		}
		_ = json.Unmarshal(raw, &correlation)
		sendErrWithAction(c, "INVALID_PAYLOAD", "invalid payload", correlation.ClientActionID)
		return false
	}
	return true
}

// getRoomState looks up the room by code. If the room is not found it sends a
// ROOM_NOT_FOUND game:error to c and returns nil, false.
func (h *Hub) getRoomState(c *client, roomCode string) (*room.GameState, bool) {
	state, err := h.store.Get(roomCode)
	if err != nil {
		if errors.Is(err, room.ErrRoomNotFound) {
			sendErr(c, "ROOM_NOT_FOUND", "room not found")
			return nil, false
		}
		slog.Error("ws: failed to load room", "roomCode", roomCode, "error", err)
		sendErr(c, "INTERNAL_ERROR", "failed to load room")
		return nil, false
	}
	return state, true
}

// updateBeforeDeadline rejects late gameplay actions and immediately reconciles expiry.
func (h *Hub) updateBeforeDeadline(roomCode string, mutateFn func(*room.GameState) error, guards ...func(*room.GameState) error) (room.GameState, error) {
	state, err := h.store.UpdateGameState(roomCode, func(state *room.GameState) error {
		for _, guard := range guards {
			if err := guard(state); err != nil {
				return err
			}
		}
		if state.Recovery.PausedAt != 0 {
			return game.ErrInvalidPhase
		}
		if end := state.NextDeadline(); state.Phase == room.GamePhasePlaying && end > 0 && h.now().UnixMilli() >= end {
			return game.ErrTurnExpired
		}
		return mutateFn(state)
	})
	if errors.Is(err, game.ErrTurnExpired) {
		h.reconcileRoomDeadline(roomCode)
	}
	return state, err
}

// gameErrorCode maps game-package sentinel errors to WS error codes.
func gameErrorCode(err error) string {
	return mappedErrorCode(err, gameErrorCodes, "INTERNAL_ERROR")
}

// roomErrorCode maps room-package sentinel errors to WS error codes.
func roomErrorCode(err error) string {
	return mappedErrorCode(err, roomErrorCodes, "INTERNAL_ERROR")
}

// mappedErrorCode resolves a sentinel error to a protocol error code.
func mappedErrorCode(err error, mappings []errorCodeMapping, fallback string) string {
	for _, mapping := range mappings {
		if errors.Is(err, mapping.err) {
			return mapping.code
		}
	}
	return fallback
}

// buildGameStatePayload builds a personalized full game-state snapshot.
func buildGameStatePayload(state *room.GameState, forPlayerID string) gameStatePayload {
	return gameStatePayload{
		DisconnectBudgetMs: config.Cfg.DisconnectBudgetMS,
		EmptyWindowMs:      state.EmptyWindowMs(),
		Paused:             state.Recovery.PausedAt != 0, ForfeitWin: state.Recovery.ForfeitWin, FrozenMs: state.FrozenTurnMs(),
		Mode:           state.RoomMode(),
		MatchID:        state.MatchID,
		RoomCode:       state.RoomCode,
		HostPlayerID:   hostPlayerID(state),
		Variation:      variationJSON{WordLengths: state.Variation.WordLengths},
		Players:        buildGamePlayersJSON(state, forPlayerID),
		DrawPileCount:  state.DrawPileCount,
		DiscardPileTop: buildOptionalCardJSON(state.DiscardPileTop),
		Turn:           buildTurnJSON(state, forPlayerID),
		Phase:          string(state.Phase),
		WinnerID:       state.WinnerID,
	}
}

func hostPlayerID(state *room.GameState) string {
	if len(state.Players) == 0 {
		return ""
	}
	return state.Players[0].ID
}

// buildGamePlayersJSON builds player snapshots, including one private hand.
func buildGamePlayersJSON(state *room.GameState, forPlayerID string) []gamePlayerJSON {
	players := make([]gamePlayerJSON, len(state.Players))
	for i, p := range state.Players {
		players[i] = buildGamePlayerJSON(p, p.ID == forPlayerID)
	}
	return players
}

// buildGamePlayerJSON converts a room player into game-state JSON.
func buildGamePlayerJSON(p room.Player, includeHand bool) gamePlayerJSON {
	return gamePlayerJSON{
		Interrupted: includeHand && p.Interrupted,
		OfflineUsed: p.OfflineUsed, OfflineSince: p.OfflineSince,
		IsBot:         p.IsBot,
		BotDifficulty: p.BotDifficulty,
		ID:            p.ID,
		Name:          p.Name,
		HandCount:     len(p.Hand),
		Hand:          maybeHandJSON(p.Hand, includeHand && !p.IsBot),
		WordBoard:     buildWordBoardJSON(p.WordBoard),
		BoardRevision: p.BoardRevision,
		IsConnected:   p.IsConnected,
	}
}

// maybeHandJSON includes hand cards only when the recipient may see them.
func maybeHandJSON(hand []room.Card, includeHand bool) []cardJSON {
	if includeHand {
		return buildHandJSON(hand)
	}
	return nil
}

// buildTurnJSON converts turn state into the wire payload shape.
func buildTurnJSON(state *room.GameState, forPlayerID string) turnJSON {
	return turnJSON{
		CurrentPlayerID: state.Turn.CurrentPlayerID,
		Phase:           string(state.Turn.Phase),
		DrawnCard:       visibleTurnDrawnCard(state, forPlayerID),
	}
}

// visibleTurnDrawnCard returns the drawn card only to the active player.
func visibleTurnDrawnCard(state *room.GameState, forPlayerID string) *cardJSON {
	if state.Turn.CurrentPlayerID != forPlayerID {
		return nil
	}

	return buildOptionalCardJSON(state.Turn.DrawnCard)
}

// buildHandJSON converts a hand of room cards into JSON cards.
func buildHandJSON(hand []room.Card) []cardJSON {
	out := make([]cardJSON, len(hand))
	for i, card := range hand {
		out[i] = buildCardJSON(card)
	}
	return out
}

// buildWordBoardJSON converts a domain word board into wire JSON.
func buildWordBoardJSON(wb room.WordBoard) wordBoardJSON {
	rows := make([]wordRowJSON, len(wb.Rows))
	for i, row := range wb.Rows {
		rows[i] = buildWordRowJSON(row)
	}
	return wordBoardJSON{Rows: rows, AllComplete: wb.AllComplete}
}

// buildWordRowJSON converts one domain word row into wire JSON.
func buildWordRowJSON(row room.WordRow) wordRowJSON {
	return wordRowJSON{
		TargetLength: row.TargetLength,
		Slots:        buildWordSlotsJSON(row.Slots),
		IsComplete:   row.IsComplete,
	}
}

// buildWordSlotsJSON converts domain slots into wire JSON slots.
func buildWordSlotsJSON(slots []room.WordSlot) []wordSlotJSON {
	out := make([]wordSlotJSON, len(slots))
	for i, slot := range slots {
		out[i] = wordSlotJSON{SlotIndex: slot.SlotIndex, Card: buildOptionalCardJSON(slot.Card)}
	}

	return out
}

// buildOptionalCardJSON converts a nullable domain card into wire JSON.
func buildOptionalCardJSON(card *room.Card) *cardJSON {
	if card == nil {
		return nil
	}

	out := buildCardJSON(*card)
	return &out
}

// buildCardJSON converts a domain card into wire JSON.
func buildCardJSON(card room.Card) cardJSON {
	return cardJSON{ID: card.ID, Letter: card.Letter}
}

// buildLobbyStatePayload builds the full lobby-state sync payload.
func buildLobbyStatePayload(state *room.GameState) lobbyStatePayload {
	return lobbyStatePayload{
		InviteToken:    state.InviteToken,
		Mode:           state.RoomMode(),
		RoomCode:       state.RoomCode,
		HostPlayerID:   hostPlayerID(state),
		Variation:      variationJSON{WordLengths: state.Variation.WordLengths},
		TurnDurationMs: state.TurnDurationMs,
		Players:        buildLobbyPlayersJSON(state.Players),
	}
}

// buildLobbyPlayersJSON converts lobby players into wire JSON.
func buildLobbyPlayersJSON(players []room.Player) []lobbyPlayerJSON {
	out := make([]lobbyPlayerJSON, len(players))
	for i, p := range players {
		out[i] = buildLobbyPlayerJSON(p)
	}
	return out
}

// buildLobbyPlayerJSON converts one lobby player into wire JSON.
func buildLobbyPlayerJSON(p room.Player) lobbyPlayerJSON {
	return lobbyPlayerJSON{
		IsBot:         p.IsBot,
		BotDifficulty: p.BotDifficulty,
		ID:            p.ID,
		Name:          p.Name,
		IsConnected:   p.IsConnected,
	}
}

// lobbyPlayerJoined builds a join broadcast payload for one player.
func lobbyPlayerJoined(state *room.GameState, playerID string) (lobbyPlayerJoinedPayload, bool) {
	player, err := state.GetPlayer(playerID)
	if err != nil {
		return lobbyPlayerJoinedPayload{}, false
	}
	return lobbyPlayerJoinedPayload{Player: buildLobbyPlayerJSON(*player)}, true
}

// boardUpdateFor captures the acting player's board and private hand.
func boardUpdateFor(state *room.GameState, playerID string) boardUpdate {
	for _, p := range state.Players {
		if p.ID == playerID {
			return boardUpdate{board: p.WordBoard, hand: buildHandJSON(p.Hand), revision: p.BoardRevision}
		}
	}
	return boardUpdate{}
}

// publicBoardPayload builds the board and hand count shared with the room.
func publicBoardPayload(playerID string, update boardUpdate) boardUpdatedPayload {
	return boardUpdatedPayload{
		PlayerID:      playerID,
		WordBoard:     buildWordBoardJSON(update.board),
		HandCount:     len(update.hand),
		BoardRevision: update.revision,
	}
}

// withActorHand adds private hand data to a copy of the public board payload.
func (p boardUpdatedPayload) withActorHand(hand []cardJSON, clientActionID string) boardUpdatedPayload {
	p.Hand = hand
	p.ClientActionID = clientActionID
	return p
}

// boardPayloadFor builds a board update with hand data only for the actor.
func boardPayloadFor(pid, playerID, clientActionID string, update boardUpdate) boardUpdatedPayload {
	payload := publicBoardPayload(playerID, update)
	if pid == playerID {
		return payload.withActorHand(update.hand, clientActionID)
	}
	return payload
}

// cardDrawnPayloadFor builds a draw payload with per-recipient card visibility.
func cardDrawnPayloadFor(state *room.GameState, pid, playerID, source string, drawnCard *room.Card) cardDrawnPayload {
	return cardDrawnPayload{
		PlayerID:       playerID,
		Source:         source,
		Card:           visibleDrawnCard(pid, playerID, source, drawnCard),
		DrawPileCount:  state.DrawPileCount,
		DiscardPileTop: buildOptionalCardJSON(state.DiscardPileTop),
	}
}

// visibleDrawnCard returns the card only for recipients allowed to see it.
func visibleDrawnCard(pid, playerID, source string, drawnCard *room.Card) *cardJSON {
	if pid == playerID || source == "discard" {
		return buildOptionalCardJSON(drawnCard)
	}
	return nil
}

// playerName looks up a player's display name for logs.
func playerName(state *room.GameState, playerID string) string {
	if state == nil {
		return ""
	}
	player, err := state.GetPlayer(playerID)
	if err != nil {
		return ""
	}
	return player.Name
}

// writeJSON writes an HTTP JSON response before WebSocket upgrade.
func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
