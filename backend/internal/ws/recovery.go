package ws

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"time"

	"github.com/gorilla/websocket"

	"github.com/sras1599/wordit/backend/internal/game"
	"github.com/sras1599/wordit/backend/internal/room"
)

// Run before accepting traffic. Redis has already frozen each active match.
func (h *Hub) RecoverMatches() {
	if source, ok := h.store.(interface{ RecoveringRooms() []string }); ok {
		for _, code := range source.RecoveringRooms() {
			if ch, started := h.registerTurnTimer(code); started {
				go h.timerLoop(code, ch)
			}
		}
	}
}

func (h *Hub) changeConnection(code, id string, connected bool) (room.GameState, error) {
	now := h.now().UnixMilli()
	return h.store.UpdateGameState(code, func(s *room.GameState) error {
		p, err := s.GetPlayer(id)
		if err != nil {
			return err
		}
		if s.Phase == room.GamePhasePlaying {
			if end := s.NextDeadline(); end > 0 && end <= now {
				return game.ErrTurnExpired
			}
		}
		p.IsConnected = connected
		if s.Phase == room.GamePhasePlaying {
			s.RefreshClocks(now)
		}
		return nil
	})
}

func (h *Hub) reschedule(s *room.GameState) {
	code := s.RoomCode
	h.stopTurnTimer(code)
	if s.Recovery.PausedAt != 0 || s.Phase != room.GamePhasePlaying {
		h.stopBotMatch(code)
	}
	if s.Phase != room.GamePhasePlaying {
		return
	}
	if ch, started := h.registerTurnTimer(code); started {
		go h.timerLoop(code, ch)
	}
	h.startBotMatch(s)
}

func (h *Hub) deleteMatch(s *room.GameState) error {
	if err := h.store.DeleteMatch(s.RoomCode, s.MatchID); err != nil {
		return err
	}
	h.stopTurnTimer(s.RoomCode)
	h.stopBotMatch(s.RoomCode)
	for _, p := range s.Players {
		h.detach(p.ID)
	}
	return nil
}

func (h *Hub) detach(id string) {
	h.mu.Lock()
	c := h.conns[id]
	delete(h.conns, id)
	h.mu.Unlock()
	if c != nil {
		// A committed forfeit can close the socket before the HTTP response
		// arrives. Tell the client this seat cannot reconnect.
		_ = c.conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(4002, "Seat closed"), time.Now().Add(time.Second))
		_ = c.conn.Close()
	}
}

func (h *Hub) ServeForfeit(w http.ResponseWriter, r *http.Request) {
	var req struct {
		PlayerID   string
		MatchID    uint64
		LeaveToken string
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req) != nil || req.PlayerID == "" {
		http.Error(w, "Invalid request", 400)
		return
	}
	code := r.PathValue("roomCode")
	defer h.lockRoom(code)()
	h.reconcileRoomDeadline(code)
	s, err := h.store.Get(code)
	if errors.Is(err, room.ErrRoomNotFound) {
		w.WriteHeader(204)
		return
	}
	if err != nil {
		http.Error(w, "Room unavailable", 503)
		return
	}
	p, err := s.GetPlayer(req.PlayerID)
	if err != nil {
		w.WriteHeader(204)
		return
	}
	if p.IsBot || p.LeaveToken != req.LeaveToken {
		http.Error(w, "Invalid session", 403)
		return
	}
	if s.MatchID != req.MatchID || s.Phase != room.GamePhasePlaying {
		http.Error(w, "Match changed", 409)
		return
	}
	if err := h.forfeit(s, p.ID); err != nil {
		http.Error(w, "Could not leave", 503)
		return
	}
	w.WriteHeader(204)
}

func (h *Hub) forfeit(previous *room.GameState, id string) error {
	if previous.RoomMode() == room.ModeBot {
		return h.deleteMatch(previous)
	}
	now := h.now().UnixMilli()
	s, err := h.store.UpdateGameState(previous.RoomCode, func(s *room.GameState) error {
		if s.MatchID != previous.MatchID || s.Phase != room.GamePhasePlaying {
			return game.ErrInvalidPhase
		}
		i := slices.IndexFunc(s.Players, func(p room.Player) bool { return p.ID == id })
		if i < 0 {
			return room.ErrPlayerNotFound
		}
		owner := id == s.Turn.CurrentPlayerID
		// Advance before removing the seat so the existing order is preserved.
		if owner {
			deadline := now + int64(s.TurnDurationMs)
			if s.Turn.DrawnCard != nil {
				if _, _, err := game.AutoDiscardDrawnCard(s, id, deadline); err != nil {
					return err
				}
			} else if err := s.AdvanceTurn(deadline); err != nil {
				return err
			}
			s.Recovery.PausedAt = 0
		}
		s.Players = slices.Delete(s.Players, i, i+1)
		if len(s.Players) == 1 {
			winner := s.Players[0].ID
			s.WinnerID = &winner
			s.Phase = room.GamePhaseFinished
			s.Turn = room.Turn{Phase: room.TurnPhaseIdle, CurrentPlayerID: winner}
			s.Recovery = room.Recovery{ForfeitWin: true}
			return nil
		}
		if owner && s.ConnectedHumans() > 0 {
			for range s.Players {
				if isCurrentPlayerConnected(s) {
					break
				}
				if err := s.AdvanceTurn(now + int64(s.TurnDurationMs)); err != nil {
					return err
				}
			}
		}
		s.RefreshClocks(now)
		return nil
	})
	if err != nil {
		return err
	}
	h.detach(id)
	h.reschedule(&s)
	h.broadcastGameToRoom(&s, "game:forfeited", map[string]string{"playerId": id, "name": playerName(previous, id)})
	h.syncGameStateToRoom(&s)
	return nil
}
