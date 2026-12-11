package http

import (
	"encoding/hex"
	"encoding/json"
	"errors"
	nethttp "net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"github.com/sras1599/wordit/backend/internal/room"
	"github.com/sras1599/wordit/backend/internal/storage/memory"
)

func roomRequest(t *testing.T, mux *nethttp.ServeMux, method, path, body string, wantStatus int) map[string]any {
	t.Helper()
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	if rec.Code != wantStatus {
		t.Fatalf("%s %s: status = %d, want %d, body = %s", method, path, rec.Code, wantStatus, rec.Body)
	}
	var response map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&response); err != nil {
		t.Fatalf("decode %s %s: %v", method, path, err)
	}
	return response
}

func TestInviteCreationLookupAndDeletion(t *testing.T) {
	store := memory.NewStore()
	mux := nethttp.NewServeMux()
	RegisterRoutes(mux, store)
	created := roomRequest(t, mux, nethttp.MethodPost, "/rooms", `{"name":"Alice"}`, 200)

	token, ok := created["inviteToken"].(string)
	if !ok {
		t.Fatalf("invite token missing: %v", created)
	}
	decoded, err := hex.DecodeString(token)
	if err != nil || len(decoded) != 8 || token != strings.ToLower(token) {
		t.Fatalf("invite token is not an 8-byte lowercase hex value: %q", token)
	}
	code := created["roomCode"].(string)
	playerID := created["playerId"].(string)
	state, err := store.GetByInvite(token)
	if err != nil || state.RoomCode != code || state.InviteToken != token {
		t.Fatalf("invite lookup = %+v, %v", state, err)
	}

	second := roomRequest(t, mux, nethttp.MethodPost, "/rooms", `{"name":"Bob"}`, 200)
	if second["inviteToken"] == token {
		t.Fatal("two rooms share an invite token")
	}

	_, deleted, err := store.RemovePlayer(code, playerID)
	if err != nil || !deleted {
		t.Fatalf("delete empty room: deleted = %t, error = %v", deleted, err)
	}
	if _, err := store.GetByInvite(token); !errors.Is(err, room.ErrRoomNotFound) {
		t.Fatalf("lookup after deletion = %v, want room not found", err)
	}
}

func TestInviteResolutionAndJoinByPhase(t *testing.T) {
	for _, phase := range []room.GamePhase{room.GamePhaseWaiting, room.GamePhasePlaying, room.GamePhaseFinished} {
		t.Run(string(phase), func(t *testing.T) {
			store := memory.NewStore()
			mux := nethttp.NewServeMux()
			RegisterRoutes(mux, store)
			entry, err := room.Create(store, "Alice")
			if err != nil {
				t.Fatal(err)
			}
			if _, err := store.UpdateGameState(entry.RoomCode, func(state *room.GameState) error {
				state.Phase = phase
				return nil
			}); err != nil {
				t.Fatal(err)
			}

			invite := "/invites/" + entry.InviteToken
			resolved := roomRequest(t, mux, nethttp.MethodGet, invite, "", 200)
			if want := (map[string]any{"phase": string(phase)}); !reflect.DeepEqual(resolved, want) {
				t.Fatalf("invite response = %v, want %v", resolved, want)
			}

			for _, path := range []string{invite + "/join", "/rooms/" + entry.RoomCode + "/join"} {
				switch phase {
				case room.GamePhaseWaiting:
					roomRequest(t, mux, nethttp.MethodPost, path, `{"name":"  "}`, 400)
					roomRequest(t, mux, nethttp.MethodPost, path, `{"name":" Alice "}`, 409)
				case room.GamePhasePlaying:
					response := roomRequest(t, mux, nethttp.MethodPost, path, `{"name":"Bob"}`, 409)
					if want := (map[string]any{"code": "GAME_IN_PROGRESS", "message": "A game is already in progress in this room."}); !reflect.DeepEqual(response, want) {
						t.Fatalf("playing join response = %v, want %v", response, want)
					}
				case room.GamePhaseFinished:
					response := roomRequest(t, mux, nethttp.MethodPost, path, `{"name":"Bob"}`, 404)
					assertRoomNotFound(t, response)
				}
			}

			if phase == room.GamePhaseWaiting {
				joined := roomRequest(t, mux, nethttp.MethodPost, invite+"/join", `{"name":" alice "}`, 200)
				if joined["roomCode"] != entry.RoomCode || joined["inviteToken"] != entry.InviteToken {
					t.Fatalf("join response = %v, want original room and invite", joined)
				}
				playerID, ok := joined["playerId"].(string)
				if !ok || playerID == "" || playerID == entry.PlayerID {
					t.Fatalf("invalid joined player ID: %v", joined["playerId"])
				}
				state, err := store.Get(entry.RoomCode)
				if err != nil {
					t.Fatal(err)
				}
				if player, err := state.GetPlayer(playerID); err != nil || player.Name != "alice" {
					t.Fatalf("joined player = %v, %v, want trimmed name alice", player, err)
				}
			}
		})
	}
}

func assertRoomNotFound(t *testing.T, response map[string]any) {
	t.Helper()
	want := map[string]any{"code": "ROOM_NOT_FOUND", "message": "This room no longer exists."}
	if !reflect.DeepEqual(response, want) {
		t.Fatalf("missing room response = %v, want %v", response, want)
	}
}

func TestUnknownInvite(t *testing.T) {
	mux := nethttp.NewServeMux()
	RegisterRoutes(mux, memory.NewStore())
	assertRoomNotFound(t, roomRequest(t, mux, nethttp.MethodGet, "/invites/unknown", "", 404))
	assertRoomNotFound(t, roomRequest(t, mux, nethttp.MethodPost, "/invites/unknown/join", `{"name":"Bob"}`, 404))
}

func TestGetRoomSession(t *testing.T) {
	store := memory.NewStore()
	mux := nethttp.NewServeMux()
	RegisterRoutes(mux, store)
	entry, err := room.Create(store, "Alice")
	if err != nil {
		t.Fatal(err)
	}
	for _, phase := range []room.GamePhase{room.GamePhaseWaiting, room.GamePhasePlaying, room.GamePhaseFinished} {
		if _, err := store.UpdateGameState(entry.RoomCode, func(state *room.GameState) error {
			state.Phase = phase
			return nil
		}); err != nil {
			t.Fatal(err)
		}

		path := "/rooms/" + entry.RoomCode + "/session?playerId="
		for playerID, inRoom := range map[string]bool{entry.PlayerID: true, "unknown": false} {
			response := roomRequest(t, mux, nethttp.MethodGet, path+playerID, "", 200)
			if want := (map[string]any{"exists": true, "phase": string(phase), "inRoom": inRoom}); !reflect.DeepEqual(response, want) {
				t.Fatalf("session response = %v, want %v", response, want)
			}
		}
	}

	response := roomRequest(t, mux, nethttp.MethodGet, "/rooms/MISSING/session?playerId="+entry.PlayerID, "", 200)
	if want := (map[string]any{"exists": false, "phase": nil, "inRoom": false}); !reflect.DeepEqual(response, want) {
		t.Fatalf("missing session response = %v, want %v", response, want)
	}
}
