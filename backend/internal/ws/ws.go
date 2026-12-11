// This file defines the WebSocket hub entrypoint and core client wrapper.
package ws

import (
	"encoding/json"
	"hash/fnv"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"github.com/sras1599/wordit/backend/internal/bot"
	"github.com/sras1599/wordit/backend/internal/dictionary"
	"github.com/sras1599/wordit/backend/internal/room"
)

var upgrader = websocket.Upgrader{
	// Origin validation is intentionally permissive for local development.
	// Restrict to known origins in production.
	CheckOrigin: func(_ *http.Request) bool { return true },
}

type client struct {
	conn *websocket.Conn
	wmu  sync.Mutex
}

// send writes a single event envelope to the client connection.
func (c *client) send(event string, payload any) {
	c.sendEnvelope(outgoingMessage{Event: event, Payload: payload})
}

func (c *client) sendGame(event string, payload any, meta gameEventMeta) {
	c.sendEnvelope(outgoingMessage{Event: event, Payload: payload, Meta: &meta})
}

func (c *client) sendEnvelope(message outgoingMessage) {
	data, err := json.Marshal(message)
	if err != nil {
		return
	}
	c.writeJSON(data)
}

func (c *client) writeJSON(data []byte) {
	c.wmu.Lock()
	defer c.wmu.Unlock()
	_ = c.conn.SetWriteDeadline(time.Now().Add(3 * time.Second))
	_ = c.conn.WriteMessage(websocket.TextMessage, data)
}

type Hub struct {
	store        room.Store
	dict         dictionary.DictionaryChecker
	now          func() time.Time
	mu           sync.RWMutex
	roomActions  [64]sync.Mutex
	botIndex     *bot.Index
	botMatches   map[string]*botMatch
	conns        map[string]*client
	activeTimers map[string]chan struct{}
	lobbyLeaves  map[string]*time.Timer
}

// NewHub creates a WebSocket hub backed by the provided room store.
func NewHub(store room.Store, dict dictionary.DictionaryChecker) *Hub {
	if dict == nil {
		dict = dictionary.NopChecker{}
	}

	var botIndex *bot.Index
	if words, ok := dict.(interface{ EachWord(func(string)) }); ok {
		botIndex = bot.NewIndex(words)
	}

	return &Hub{
		botIndex:     botIndex,
		botMatches:   make(map[string]*botMatch),
		store:        store,
		dict:         dict,
		now:          time.Now,
		conns:        make(map[string]*client),
		activeTimers: make(map[string]chan struct{}),
		lobbyLeaves:  make(map[string]*time.Timer),
	}
}

// ServeWS validates the request, upgrades the socket, and starts the read loop.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	req, ok := h.validateWSRequest(w, r)
	if !ok {
		return
	}

	c, ok := h.upgradeClient(w, r, req)
	if !ok {
		return
	}

	release := h.lockRoom(req.roomCode)
	state, err := h.store.Get(req.roomCode)
	if err != nil {
		release()
		_ = c.conn.Close()
		return
	}
	if _, err := state.GetPlayer(req.playerID); err != nil {
		release()
		_ = c.conn.Close()
		return
	}
	h.replaceClient(req.playerID, c)
	h.logClientConnected(req)
	h.handleClientConnected(c, req.roomCode, req.playerID)
	release()

	defer h.closeClient(c, req)
	h.readLoop(c, req.roomCode, req.playerID)
}

// Serialize mutations and their broadcasts for a room, including timer and bot actions.
func (h *Hub) lockRoom(roomCode string) func() {
	hash := fnv.New32a()
	_, _ = hash.Write([]byte(roomCode))
	lock := &h.roomActions[hash.Sum32()%uint32(len(h.roomActions))]
	lock.Lock()
	return lock.Unlock
}
