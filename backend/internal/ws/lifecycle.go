// This file handles connect and disconnect behavior across lobby and game phases.
package ws

import (
	"errors"
	"log/slog"
	"time"

	"github.com/sras1599/wordit/backend/internal/room"
)

// handleClientConnected sends the appropriate lobby or game sync on connect.
func (h *Hub) handleClientConnected(c *client, roomCode, playerID string) {
	state, ok := h.getRoomState(c, roomCode)
	if !ok {
		return
	}

	if state.Phase == room.GamePhaseWaiting {
		h.handleLobbyJoin(c, roomCode, playerID)
		return
	}

	h.syncGameConnection(c, roomCode, playerID)
}

// closeClient updates the roster only if the socket is still the active one.
func (h *Hub) closeClient(c *client, req wsRequest) {
	defer c.conn.Close()
	defer h.lockRoom(req.roomCode)()

	h.mu.Lock()
	if h.conns[req.playerID] != c {
		h.mu.Unlock()
		return
	}
	delete(h.conns, req.playerID)

	h.mu.Unlock()
	h.recordDisconnect(req)
}

func (h *Hub) recordDisconnect(req wsRequest) {
	h.reconcileRoomDeadline(req.roomCode)
	state, err := h.changeConnection(req.roomCode, req.playerID, false)

	h.logClientDisconnected(req)
	if err != nil {
		if !errors.Is(err, room.ErrRoomNotFound) && !errors.Is(err, room.ErrPlayerNotFound) {
			h.retryDisconnect(req)
		}
		return
	}
	if state.Phase == room.GamePhaseWaiting {
		h.scheduleUnconnectedLobbySeats(&state)
		h.broadcastToRoom(req.roomCode, "lobby:state", buildLobbyStatePayload(&state))
		return
	}
	h.broadcastGameToRoom(&state, "game:player_disconnected", playerEventPayload{PlayerID: req.playerID})
	if state.Phase == room.GamePhasePlaying {
		h.reschedule(&state)
		h.syncGameStateToRoom(&state)
	}
}

// Give visible or start-blocking offline seats a deadline, including seats
// reserved by clients that never opened a WebSocket.
func (h *Hub) scheduleUnconnectedLobbySeats(state *room.GameState) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, player := range state.Players {
		if !player.IsBot && !player.IsConnected && h.lobbyLeaves[player.ID] == nil {
			h.scheduleLobbyDeparture(state.RoomCode, player.ID)
		}
	}
}

// Give a reloading client time to reconnect or move from the finished game to
// the waiting lobby. An explicit departure skips this delay.
func (h *Hub) scheduleLobbyDeparture(roomCode, playerID string) {
	var timer *time.Timer
	timer = time.AfterFunc(5*time.Second, func() {
		defer h.lockRoom(roomCode)()
		h.mu.Lock()
		if h.lobbyLeaves[playerID] != timer {
			h.mu.Unlock()
			return
		}
		delete(h.lobbyLeaves, playerID)
		state, deleted, err := h.store.RemovePlayer(roomCode, playerID)
		h.mu.Unlock()
		h.announceLobbyDeparture(roomCode, playerID, state, deleted, err)
	})
	h.lobbyLeaves[playerID] = timer
}

func (h *Hub) handleLobbyLeave(c *client, roomCode, playerID string) {
	h.mu.Lock()
	if h.conns[playerID] != c {
		h.mu.Unlock()
		return
	}
	state, deleted, err := h.store.RemovePlayer(roomCode, playerID)
	h.mu.Unlock()
	h.announceLobbyDeparture(roomCode, playerID, state, deleted, err)
}

func (h *Hub) announceLobbyDeparture(roomCode, playerID string, state room.GameState, deleted bool, err error) {
	if err == nil {
		if deleted {
			h.stopBotMatch(roomCode)
			h.stopTurnTimer(roomCode)
		} else {
			h.broadcastLobbyDisconnect(roomCode, playerID, state)
		}
	}
	if err != nil && !errors.Is(err, room.ErrRoomNotFound) && !errors.Is(err, room.ErrPlayerNotFound) && !errors.Is(err, room.ErrGameAlreadyStarted) {
		slog.Error("ws: failed to remove lobby player", "roomCode", roomCode, "playerId", playerID, "error", err)
	}
}

// broadcastLobbyDisconnect announces a lobby departure to remaining clients.
func (h *Hub) broadcastLobbyDisconnect(roomCode, playerID string, state room.GameState) {
	h.broadcastToRoom(roomCode, "lobby:player_disconnected", lobbyPlayerDisconnectedPayload{
		PlayerID:     playerID,
		HostPlayerID: state.Players[0].ID,
	})
}

// A transient store failure must not leave a closed socket connected forever.
func (h *Hub) retryDisconnect(req wsRequest) {
	time.AfterFunc(time.Second, func() {
		defer h.lockRoom(req.roomCode)()
		h.mu.RLock()
		active := h.conns[req.playerID] != nil
		h.mu.RUnlock()
		if active {
			return
		}
		s, err := h.store.Get(req.roomCode)
		if errors.Is(err, room.ErrRoomNotFound) {
			return
		}
		if err != nil {
			h.retryDisconnect(req)
			return
		}
		p, err := s.GetPlayer(req.playerID)
		if err != nil || !p.IsConnected {
			return
		}
		h.recordDisconnect(req)
	})
}
