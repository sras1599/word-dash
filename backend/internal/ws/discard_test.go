package ws

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
	"github.com/sras1599/wordit/backend/internal/game"
	"github.com/sras1599/wordit/backend/internal/room"
	"github.com/sras1599/wordit/backend/internal/storage/memory"
)

func TestDiscardReconcilesActorBeforeEndingTurn(t *testing.T) {
	for _, tc := range []struct {
		name      string
		source    string
		fromBoard bool
		timeout   bool
		handCount int
	}{
		{name: "manual from hand", handCount: 1},
		{name: "manual final hand card"},
		{name: "manual from board", fromBoard: true, handCount: 1},
		{name: "manual after drawing from deck", source: "draw", handCount: 1},
		{name: "manual after drawing from discard pile", source: "discard", handCount: 1},
		{name: "timeout with drawn card in hand", source: "draw", timeout: true},
		{name: "timeout with drawn card on board", source: "draw", fromBoard: true, timeout: true, handCount: 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			state := timerTestState(room.TurnPhaseArrange)
			player := &state.Players[0]
			player.BoardRevision = 7
			card := room.Card{ID: "discarded", Letter: "A"}
			kept := room.Card{ID: "kept", Letter: "A"}
			if tc.handCount == 1 {
				player.Hand = []room.Card{kept}
			}
			switch tc.source {
			case "draw":
				state.DrawPile = []room.Card{card}
				state.DrawPileCount = 1
			case "discard":
				state.DiscardPile = []room.Card{card}
				state.DiscardPileTop = &card
			}
			if tc.source != "" {
				state.Turn.Phase = room.TurnPhaseDraw
				drawn, err := game.DrawCard(state, player.ID, tc.source)
				if err != nil || drawn == nil || drawn.ID != card.ID {
					t.Fatalf("drawn card = %#v, error = %v, want %s", drawn, err, card.ID)
				}
			} else {
				player.Hand = append(player.Hand, card)
				state.Turn.DrawnCard = &card
				if tc.handCount == 1 {
					state.Turn.DrawnCard = &kept
				}
			}
			if tc.fromBoard {
				player.Hand = slices.DeleteFunc(player.Hand, func(candidate room.Card) bool { return candidate.ID == card.ID })
				player.WordBoard.Rows[0].Slots[0].Card = &card
			}

			store := memory.NewStore()
			if err := store.Put(state); err != nil {
				t.Fatalf("put state: %v", err)
			}
			hub := NewHub(store, nil)
			actor, peer := discardTestSocket(t)
			hub.conns[player.ID] = actor
			reason, actionID := "discarded", "discard-action"
			if tc.timeout {
				reason, actionID = "timeout", ""
				hub.now = func() time.Time { return time.UnixMilli(state.Turn.EndsAtUnixMs) }
				hub.handleTurnTimeout(state.RoomCode)
			} else {
				hub.now = func() time.Time { return time.UnixMilli(state.Turn.EndsAtUnixMs - 1) }
				hub.dispatchMessage(actor, state.RoomCode, player.ID, incomingMessage{
					Event:   "game:discard_card",
					Payload: json.RawMessage(`{"cardId":"discarded","clientActionId":"discard-action"}`),
				})
			}

			var update boardUpdatedPayload
			readDiscardTestEvent(t, peer, "game:board_updated", &update)
			if update.PlayerID != player.ID || update.BoardRevision != 8 || update.ClientActionID != actionID {
				t.Fatalf("actor update = %#v, want player %s, revision 8 and action %q", update, player.ID, actionID)
			}
			if update.HandCount != tc.handCount || len(update.Hand) != tc.handCount {
				t.Fatalf("actor hand = %#v, count = %d, want %d cards", update.Hand, update.HandCount, tc.handCount)
			}
			if tc.handCount == 1 && update.Hand[0].ID != kept.ID {
				t.Fatalf("remaining card = %s, want %s", update.Hand[0].ID, kept.ID)
			}
			if update.WordBoard.Rows[0].Slots[0].Card != nil {
				t.Fatal("discarded card remains on the actor's board")
			}
			var ended turnEndedPayload
			readDiscardTestEvent(t, peer, "game:turn_ended", &ended)
			if ended.PlayerID != player.ID || ended.Reason != reason || ended.NextPlayerID != "player-2" ||
				ended.DiscardedCard.ID != card.ID || ended.DiscardPileTop.ID != card.ID {
				t.Fatalf("turn end = %#v, want %s with card %s", ended, reason, card.ID)
			}

			saved, err := store.Get(state.RoomCode)
			if err != nil {
				t.Fatalf("get state: %v", err)
			}
			if len(saved.DiscardPile) != 1 || saved.DiscardPile[0].ID != card.ID {
				t.Fatalf("discard pile = %#v, want one card with ID %s", saved.DiscardPile, card.ID)
			}
			snapshot := buildGameStatePayload(saved, player.ID)
			if snapshot.DiscardPileTop == nil || snapshot.DiscardPileTop.ID != card.ID ||
				snapshot.Players[0].BoardRevision != update.BoardRevision ||
				!slices.Equal(snapshot.Players[0].Hand, update.Hand) ||
				snapshot.Players[0].WordBoard.Rows[0].Slots[0].Card != nil {
				t.Fatalf("snapshot does not match the discard: %#v", snapshot)
			}
		})
	}
}

func discardTestSocket(t *testing.T) (*client, *websocket.Conn) {
	t.Helper()
	accepted := make(chan *websocket.Conn, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r, nil)
		if err == nil {
			accepted <- conn
		}
	}))
	t.Cleanup(server.Close)
	peer, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(server.URL, "http"), nil)
	if err != nil {
		t.Fatalf("dial actor socket: %v", err)
	}
	t.Cleanup(func() { _ = peer.Close() })
	conn := <-accepted
	t.Cleanup(func() { _ = conn.Close() })
	if err := peer.SetReadDeadline(time.Now().Add(time.Second)); err != nil {
		t.Fatalf("set actor read deadline: %v", err)
	}
	return &client{conn: conn}, peer
}

func readDiscardTestEvent(t *testing.T, peer *websocket.Conn, event string, payload any) {
	t.Helper()
	var message incomingMessage
	if err := peer.ReadJSON(&message); err != nil {
		t.Fatalf("read %s: %v", event, err)
	}
	if message.Event != event {
		t.Fatalf("event = %s, want %s", message.Event, event)
	}
	if err := json.Unmarshal(message.Payload, payload); err != nil {
		t.Fatalf("decode %s: %v", event, err)
	}
}
