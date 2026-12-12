// This file handles WebSocket request validation and client registration.
package ws

import (
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/gorilla/websocket"
	"github.com/sras1599/wordit/backend/internal/room"
)

type wsRequest struct {
	roomCode   string
	playerID   string
	playerName string
}

// validateWSRequest checks query params, room existence, and player membership.
func (h *Hub) validateWSRequest(w http.ResponseWriter, r *http.Request) (wsRequest, bool) {
	req := wsRequest{roomCode: r.URL.Query().Get("roomCode"), playerID: r.URL.Query().Get("playerId")}
	if req.roomCode == "" || req.playerID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "missing required query params: roomCode and playerId"})
		return req, false
	}

	state, ok := h.loadWSRoom(w, req.roomCode)
	if !ok {
		return req, false
	}

	return h.validateWSPlayer(w, req, state)
}

// loadWSRoom loads a room or writes the matching HTTP error before upgrade.
func (h *Hub) loadWSRoom(w http.ResponseWriter, roomCode string) (*room.GameState, bool) {
	state, err := h.store.Get(roomCode)
	if err == nil {
		return state, true
	}
	if errors.Is(err, room.ErrRoomNotFound) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "room not found"})
		return nil, false
	}
	slog.Error("ws: failed to load room", "roomCode", roomCode, "error", err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load room"})
	return nil, false
}

// validateWSPlayer confirms the connecting player belongs to the room.
func (h *Hub) validateWSPlayer(w http.ResponseWriter, req wsRequest, state *room.GameState) (wsRequest, bool) {
	player, err := state.GetPlayer(req.playerID)
	if state.RoomMode() == room.ModeBot && (err != nil || player.IsBot) {
		writeJSON(w, http.StatusForbidden, map[string]string{
			"error": room.ErrBotRoomJoinForbidden.Error(), "code": "BOT_ROOM_JOIN_FORBIDDEN",
		})
		return req, false
	}
	if err != nil {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "player not in room"})
		return req, false
	}
	req.playerName = player.Name
	return req, true
}

// upgradeClient upgrades an accepted HTTP request into a tracked WebSocket client.
func (h *Hub) upgradeClient(w http.ResponseWriter, r *http.Request, req wsRequest) (*client, bool) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		slog.Error("ws: upgrade error", "player", formatPlayer(req.playerID, req.playerName), "error", err)
		return nil, false
	}
	return &client{conn: conn}, true
}

// replaceClient stores the active client and closes any previous connection.
func (h *Hub) replaceClient(playerID string, c *client) {
	h.mu.Lock()
	previousClient := h.conns[playerID]
	h.conns[playerID] = c
	if timer := h.lobbyLeaves[playerID]; timer != nil {
		timer.Stop()
		delete(h.lobbyLeaves, playerID)
	}
	h.mu.Unlock()
	closePreviousClient(previousClient, c)
}

// closePreviousClient closes a superseded connection after replacement.
func closePreviousClient(previousClient, c *client) {
	if previousClient != nil && previousClient != c {
		_ = previousClient.conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(4001, "Session opened elsewhere"), time.Now().Add(time.Second))
		_ = previousClient.conn.Close()
	}
}

// logClientConnected records a successful WebSocket connection.
func (h *Hub) logClientConnected(req wsRequest) {
	slog.Info("ws: client connected", "roomCode", req.roomCode, "player", formatPlayer(req.playerID, req.playerName))
}

// logClientDisconnected records a WebSocket disconnection.
func (h *Hub) logClientDisconnected(req wsRequest) {
	slog.Info("ws: client disconnected", "roomCode", req.roomCode, "player", formatPlayer(req.playerID, req.playerName))
}

// formatPlayer returns the shared player label used in logs.
func formatPlayer(playerID, playerName string) string {
	return fmt.Sprintf("%s (%s)", playerID, playerName)
}
