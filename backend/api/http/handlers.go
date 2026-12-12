package http

import (
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/sras1599/wordit/backend/internal/room"
)

type responseWriter struct {
	http.ResponseWriter
	statusCode int
}

func (rw *responseWriter) WriteHeader(code int) {
	rw.statusCode = code
	rw.ResponseWriter.WriteHeader(code)
}

func RegisterRoutes(mux *http.ServeMux, store room.Store) {
	mux.HandleFunc("/healthz", handleHealth)

	mux.HandleFunc("POST /rooms", func(w http.ResponseWriter, r *http.Request) {
		handleCreateRoom(w, r, store)
	})
	mux.HandleFunc("/rooms", handleMethodNotAllowed)

	mux.HandleFunc("GET /rooms/{roomCode}", func(w http.ResponseWriter, r *http.Request) {
		handleGetRoom(w, r, store)
	})
	mux.HandleFunc("/rooms/{roomCode}", handleMethodNotAllowed)

	mux.HandleFunc("POST /rooms/{roomCode}/join", func(w http.ResponseWriter, r *http.Request) {
		handleJoinRoom(w, r, store)
	})
	mux.HandleFunc("/rooms/{roomCode}/join", handleMethodNotAllowed)

	mux.HandleFunc("GET /invites/{token}", func(w http.ResponseWriter, r *http.Request) {
		handleGetInvite(w, r, store)
	})
	mux.HandleFunc("POST /invites/{token}/join", func(w http.ResponseWriter, r *http.Request) {
		handleJoinRoom(w, r, store)
	})
	mux.HandleFunc("GET /rooms/{roomCode}/session", func(w http.ResponseWriter, r *http.Request) {
		handleGetSession(w, r, store)
	})
}

func CORSMiddleware(origin string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}

func LoggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rw := &responseWriter{ResponseWriter: w, statusCode: http.StatusOK}
		next.ServeHTTP(rw, r)
		slog.Info("http request",
			"method", r.Method,
			"route", r.Pattern,
			"status", rw.statusCode,
			"latency_ms", time.Since(start).Milliseconds(),
		)
	})
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func handleMethodNotAllowed(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
}

func handleCreateRoom(w http.ResponseWriter, r *http.Request, store room.Store) {
	var body struct {
		Name     string          `json:"name"`
		Mode     json.RawMessage `json:"mode"`
		BotCount json.RawMessage `json:"botCount"`
	}

	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}

	if strings.TrimSpace(body.Name) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name is required"})
		return
	}

	hostName := strings.TrimSpace(body.Name)
	mode := room.ModeFriends
	if body.Mode != nil {
		mode = ""
		if err := json.Unmarshal(body.Mode, &mode); err != nil || mode == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": room.ErrInvalidRoomMode.Error()})
			return
		}
	}
	botCount := 0
	if body.BotCount != nil {
		var value *int
		if err := json.Unmarshal(body.BotCount, &value); err != nil || value == nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "botCount must be an integer"})
			return
		}
		botCount = *value
	}
	session, err := room.CreateWithMode(store, hostName, mode, botCount)
	if errors.Is(err, room.ErrInvalidRoomMode) || errors.Is(err, room.ErrInvalidBotCount) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if err != nil {
		slog.Error("create room: storage error", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to create room"})
		return
	}

	slog.Info("room created", "roomCode", session.RoomCode, "player", fmt.Sprintf("%s (%s)", session.PlayerID, hostName))

	writeJSON(w, http.StatusOK, session)
}

func handleGetRoom(w http.ResponseWriter, r *http.Request, store room.Store) {
	roomCode := r.PathValue("roomCode")
	state, err := store.Get(roomCode)

	if errors.Is(err, room.ErrRoomNotFound) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "room not found"})
		return
	}

	if err != nil {
		slog.Error("get room: storage error", "roomCode", roomCode, "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load room"})
		return
	}

	if state.RoomMode() == room.ModeBot {
		player, err := state.GetPlayer(r.URL.Query().Get("playerId"))
		if err != nil || player.IsBot {
			writeBotRoomForbidden(w)
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]string{"roomCode": state.RoomCode, "mode": string(state.RoomMode())})
}

func handleGetInvite(w http.ResponseWriter, r *http.Request, store room.Store) {
	w.Header().Set("Cache-Control", "no-store")
	state, err := store.GetByInvite(r.PathValue("token"))
	if writeRoomLookupError(w, err) {
		return
	}
	writeJSON(w, http.StatusOK, map[string]room.GamePhase{"phase": state.Phase})
}

func handleGetSession(w http.ResponseWriter, r *http.Request, store room.Store) {
	w.Header().Set("Cache-Control", "no-store")
	type sessionStatus struct {
		Remaining *int64          `json:"remainingMs,omitempty"`
		MatchID   uint64          `json:"matchId,omitempty"`
		Mode      room.Mode       `json:"mode,omitempty"`
		Exists    bool            `json:"exists"`
		Phase     *room.GamePhase `json:"phase"`
		InRoom    bool            `json:"inRoom"`
	}

	state, err := store.Get(r.PathValue("roomCode"))
	if errors.Is(err, room.ErrRoomNotFound) {
		writeJSON(w, http.StatusOK, sessionStatus{})
		return
	}
	if writeRoomLookupError(w, err) {
		return
	}
	player, playerErr := state.GetPlayer(r.URL.Query().Get("playerId"))
	status := sessionStatus{Exists: true, Phase: &state.Phase, InRoom: playerErr == nil}
	if r.URL.Query().Get("recovery") != "1" {
		writeJSON(w, http.StatusOK, status)
		return
	}
	status.Mode, status.MatchID = state.RoomMode(), state.MatchID
	if playerErr == nil && state.Phase == room.GamePhasePlaying && !player.IsConnected {
		now := time.Now().UnixMilli()
		left := player.DisconnectRemaining(now)
		if end := state.Recovery.EmptyUntil; end != 0 {
			left = max(0, end-now)
		}
		status.Remaining = &left
	}
	writeJSON(w, http.StatusOK, status)
}

func writeRoomLookupError(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, room.ErrRoomNotFound) {
		writeAPIError(w, http.StatusNotFound, "ROOM_NOT_FOUND", "This room no longer exists.")
	} else {
		slog.Error("load room: storage error", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load room"})
	}
	return true
}

func handleJoinRoom(w http.ResponseWriter, r *http.Request, store room.Store) {
	roomCode := r.PathValue("roomCode")
	token := r.PathValue("token")
	if token != "" {
		state, err := store.GetByInvite(token)
		if writeRoomLookupError(w, err) {
			return
		}
		roomCode = state.RoomCode
	}

	var body struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}
	name := strings.TrimSpace(body.Name)
	if name == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name is required"})
		return
	}

	session, err := room.Join(store, roomCode, token, name)
	switch {
	case errors.Is(err, room.ErrBotRoomJoinForbidden):
		writeBotRoomForbidden(w)
	case errors.Is(err, room.ErrGameAlreadyStarted):
		writeAPIError(w, http.StatusConflict, "GAME_IN_PROGRESS", "A game is already in progress in this room.")
	case errors.Is(err, room.ErrRoomNotFound):
		writeAPIError(w, http.StatusNotFound, "ROOM_NOT_FOUND", "This room no longer exists.")
	case errors.Is(err, room.ErrPlayerDuplicate):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "a player with that name is already in the room"})
	case err != nil:
		slog.Error("join room: storage error", "roomCode", roomCode, "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to join room"})
	default:
		slog.Info("player joined room", "roomCode", roomCode, "player", fmt.Sprintf("%s (%s)", session.PlayerID, name))
		writeJSON(w, http.StatusOK, session)
	}
}

func writeAPIError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]string{"code": code, "message": message})
}

func writeBotRoomForbidden(w http.ResponseWriter) {
	writeJSON(w, http.StatusForbidden, map[string]string{
		"code":  "BOT_ROOM_JOIN_FORBIDDEN",
		"error": room.ErrBotRoomJoinForbidden.Error(),
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
