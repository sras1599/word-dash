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

	state, err := h.store.MarkPlayerDisconnected(req.roomCode, req.playerID)
	if err == nil && state.Phase == room.GamePhaseWaiting {
		h.scheduleLobbyDeparture(req.roomCode, req.playerID)
	}
	h.mu.Unlock()

	h.logClientDisconnected(req)
	if err == nil && state.Phase != room.GamePhaseWaiting {
		h.broadcastGameToRoom(&state, "game:player_disconnected", playerEventPayload{PlayerID: req.playerID})
		if state.RoomMode() == room.ModeBot && state.Turn.CurrentPlayerID == req.playerID && canSkipDisconnected(&state) {
			h.skipDisconnectedTurns(req.roomCode)
			h.wakeBots(req.roomCode)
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
