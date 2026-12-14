// This file handles lobby-phase WebSocket events.
package ws

import (
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"

	"github.com/sras1599/wordit/backend/config"
	"github.com/sras1599/wordit/backend/internal/deck"
	"github.com/sras1599/wordit/backend/internal/room"
)

// handleLobbyJoin syncs lobby state and announces first-time connections.
func (h *Hub) handleLobbyJoin(c *client, roomCode, playerID string) {
	current, ok := h.getRoomState(c, roomCode)
	if !ok {
		return
	}
	if current.Phase != room.GamePhaseWaiting {
		sendErr(c, "INVALID_PHASE", "the room is already in play")
		return
	}
	alreadyConnected := h.store.IsPlayerConnected(roomCode, playerID)

	state, err := h.store.MarkPlayerConnected(roomCode, playerID)
	if err != nil {
		sendErr(c, roomErrorCode(err), err.Error())
		return
	}

	h.scheduleUnconnectedLobbySeats(&state)
	c.send("lobby:state", buildLobbyStatePayload(&state))
	if !alreadyConnected {
		h.broadcastLobbyPlayerJoined(&state, playerID)
	}
}

// broadcastLobbyPlayerJoined notifies other clients about a new lobby player.
func (h *Hub) broadcastLobbyPlayerJoined(state *room.GameState, playerID string) {
	payload, ok := lobbyPlayerJoined(state, playerID)
	if !ok {
		return
	}
	for _, other := range h.roomClientsExcept(state, playerID) {
		other.send("lobby:player_joined", payload)
	}
}

// handleLobbySettingsChanged validates and applies host lobby settings changes.
func (h *Hub) handleLobbySettingsChanged(c *client, roomCode, playerID string, rawPayload json.RawMessage) {
	req, ok := decodeLobbySettings(c, rawPayload)
	if !ok {
		return
	}
	variation := room.Variation{WordLengths: req.Variation.WordLengths}
	state, err := h.store.UpdateLobbySettings(roomCode, playerID, variation, req.TurnDurationMs)
	if err != nil {
		sendErr(c, roomErrorCode(err), err.Error())
		return
	}
	h.broadcastLobbySettingsChanged(roomCode, state)
}

// decodeLobbySettings decodes and validates the settings-change request payload.
func decodeLobbySettings(c *client, rawPayload json.RawMessage) (lobbySettingsChangedRequest, bool) {
	var req lobbySettingsChangedRequest
	if !decodePayload(c, rawPayload, &req) {
		return req, false
	}
	return req, validateLobbySettings(c, req)
}

// validateLobbySettings enforces server-side bounds for lobby settings.
func validateLobbySettings(c *client, req lobbySettingsChangedRequest) bool {
	if req.TurnDurationMs < config.Cfg.MinTurnDurationMS || req.TurnDurationMs > room.MaxTurnDurationMs {
		sendErr(c, "INVALID_TURN_DURATION", fmt.Sprintf("turnDurationMs must be between %d and %d", config.Cfg.MinTurnDurationMS, room.MaxTurnDurationMs))
		return false
	}
	if len(req.Variation.WordLengths) == 0 {
		sendErr(c, "INVALID_WORD_LENGTHS", "variation must have at least one word length")
		return false
	}
	return true
}

// broadcastLobbySettingsChanged sends updated settings to the whole lobby.
func (h *Hub) broadcastLobbySettingsChanged(roomCode string, state room.GameState) {
	h.broadcastToRoom(roomCode, "lobby:settings_changed", lobbySettingsChangedPayload{
		Variation:      variationJSON{WordLengths: state.Variation.WordLengths},
		TurnDurationMs: state.TurnDurationMs,
	})
}

// handleLobbyStartGame creates a deck, starts the game, and announces navigation.
func (h *Hub) handleLobbyStartGame(c *client, roomCode, playerID string) {
	drawPile, err := deck.New()
	if err != nil {
		sendErr(c, "INTERNAL_ERROR", "failed to create deck")
		return
	}
	state, ok := h.startGame(c, roomCode, playerID, drawPile)
	if ok {
		h.announceGameStarting(roomCode, playerID, state)
		h.startBotMatch(&state)
	}
}

// startGame transitions the room into play and starts its turn timer.
func (h *Hub) startGame(c *client, roomCode, playerID string, drawPile []room.Card) (room.GameState, bool) {
	state, err := h.store.UpdateGameState(roomCode, func(state *room.GameState) error {
		return state.StartLobbyGame(playerID, drawPile, h.nextTurnDeadlineMs(state))
	})
	if err != nil {
		sendErr(c, roomErrorCode(err), err.Error())
		if errors.Is(err, room.ErrPlayersOffline) || errors.Is(err, room.ErrNotEnoughPlayers) {
			if current, ok := h.getRoomState(c, roomCode); ok && current.Phase == room.GamePhaseWaiting {
				h.scheduleUnconnectedLobbySeats(current)
				c.send("lobby:state", buildLobbyStatePayload(current))
			}
		}
		return state, false
	}
	h.startTurnTimer(roomCode)
	return state, true
}

// announceGameStarting logs and broadcasts the lobby-to-game transition.
func (h *Hub) announceGameStarting(roomCode, playerID string, state room.GameState) {
	slog.Info("ws: game starting", "roomCode", roomCode, "player", formatPlayer(playerID, playerName(&state, playerID)))
	h.broadcastToRoom(roomCode, "lobby:game_starting", map[string]string{"roomCode": roomCode})
}

func (h *Hub) handleBotDifficultyChanged(c *client, roomCode, playerID string, rawPayload json.RawMessage) {
	var req botDifficultyChangedRequest
	if err := json.Unmarshal(rawPayload, &req); err != nil {
		sendErr(c, "INVALID_BOT_DIFFICULTY", "invalid bot difficulty payload")
		return
	}
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(rawPayload, &fields); err != nil {
		sendErr(c, "INVALID_BOT_DIFFICULTY", "invalid bot difficulty payload")
		return
	}
	if _, supplied := fields["playerId"]; supplied && req.PlayerID == nil {
		sendErr(c, "INVALID_BOT_DIFFICULTY", "playerId must be a bot ID")
		return
	}
	state, err := h.store.UpdateGameState(roomCode, func(state *room.GameState) error {
		return state.SetBotDifficulty(playerID, req.PlayerID, req.Difficulty)
	})
	if err != nil {
		sendErr(c, roomErrorCode(err), err.Error())
		return
	}
	h.broadcastToRoom(roomCode, "lobby:state", buildLobbyStatePayload(&state))
}

func (h *Hub) handleLobbyRestart(c *client, roomCode, playerID string) {
	current, ok := h.getRoomState(c, roomCode)
	if !ok {
		return
	}
	var freshDeck []room.Card
	if current.RoomMode() == room.ModeBot && current.Phase == room.GamePhaseFinished && hostPlayerID(current) == playerID {
		var err error
		freshDeck, err = deck.New()
		if err != nil {
			sendErr(c, "INTERNAL_ERROR", "failed to create deck")
			return
		}
	}
	state, err := h.store.UpdateGameState(roomCode, func(state *room.GameState) error {
		return state.Restart(playerID, freshDeck, h.nextTurnDeadlineMs(state))
	})
	if err != nil {
		sendErr(c, roomErrorCode(err), err.Error())
		return
	}

	h.stopTurnTimer(roomCode)
	h.stopBotMatch(roomCode)
	if state.Phase == room.GamePhaseWaiting {
		h.broadcastToRoom(roomCode, "lobby:restarted", nil)
		h.broadcastToRoom(roomCode, "lobby:state", buildLobbyStatePayload(&state))
		return
	}
	h.syncGameStateToRoom(&state)
	h.startTurnTimer(roomCode)
	h.startBotMatch(&state)
}
