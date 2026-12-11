// This file centralizes room client snapshots and outbound broadcasts.
package ws

import (
	"encoding/json"
	"log/slog"

	"github.com/sras1599/wordit/backend/internal/room"
)

// broadcastToRoom sends an event to every currently connected player in a room.
func (h *Hub) broadcastToRoom(roomCode, event string, payload any) {
	state, err := h.store.Get(roomCode)
	if err != nil {
		return
	}
	slog.Debug("ws: broadcasting event", "event", event, "roomCode", roomCode)
	sendRoomEnvelope(h.roomClients(state), outgoingMessage{Event: event, Payload: payload})
}

func (h *Hub) broadcastGameToRoom(state *room.GameState, event string, payload any) {
	slog.Debug("ws: broadcasting event", "event", event, "roomCode", state.RoomCode)
	meta := h.gameMeta(state)
	sendRoomEnvelope(h.roomClients(state), outgoingMessage{Event: event, Payload: payload, Meta: &meta})
}

// sendRoomEnvelope encodes an identical event once for all recipients.
func sendRoomEnvelope(clients map[string]*client, message outgoingMessage) {
	if len(clients) == 0 {
		return
	}
	data, err := json.Marshal(message)
	if err != nil {
		return
	}
	for _, cl := range clients {
		cl.writeJSON(data)
	}
}

func (h *Hub) gameMeta(state *room.GameState) gameEventMeta {
	meta := gameEventMeta{ServerNowMs: h.now().UnixMilli()}
	if state.Phase == room.GamePhasePlaying {
		meta.Turn = &turnMetaJSON{
			Sequence: state.Turn.Sequence, EndsAtMs: state.Turn.EndsAtUnixMs, DurationMs: state.TurnDurationMs,
		}
	}
	return meta
}

// roomClients snapshots connected clients for the players in state.
func (h *Hub) roomClients(state *room.GameState) map[string]*client {
	h.mu.RLock()
	defer h.mu.RUnlock()
	clients := make(map[string]*client, len(state.Players))
	for _, p := range state.Players {
		if p.IsBot {
			continue
		}
		if cl, ok := h.conns[p.ID]; ok {
			clients[p.ID] = cl
		}
	}
	return clients
}

// roomClientsExcept returns connected room clients except one player.
func (h *Hub) roomClientsExcept(state *room.GameState, excludedPlayerID string) []*client {
	h.mu.RLock()
	defer h.mu.RUnlock()
	clients := make([]*client, 0, len(state.Players))
	for _, p := range state.Players {
		if p.IsBot || p.ID == excludedPlayerID {
			continue
		}
		if cl, ok := h.conns[p.ID]; ok {
			clients = append(clients, cl)
		}
	}
	return clients
}

// broadcastBoardUpdated sends a board update with private hand data scoped per player.
func (h *Hub) broadcastBoardUpdated(state *room.GameState, playerID, clientActionID string, update boardUpdate) {
	clients := h.roomClients(state)
	if len(clients) == 0 {
		return
	}

	const event = "game:board_updated"
	meta := h.gameMeta(state)
	publicPayload := publicBoardPayload(playerID, update)
	if actor, ok := clients[playerID]; ok {
		actor.sendGame(event, publicPayload.withActorHand(update.hand, clientActionID), meta)
		delete(clients, playerID)
	}
	sendRoomEnvelope(clients, outgoingMessage{Event: event, Payload: publicPayload, Meta: &meta})
}

// syncGameStateToRoom sends personalized full game-state snapshots to a room.
func (h *Hub) syncGameStateToRoom(state *room.GameState) {
	meta := h.gameMeta(state)
	for playerID, cl := range h.roomClients(state) {
		cl.sendGame("game:state", buildGameStatePayload(state, playerID), meta)
	}
}
