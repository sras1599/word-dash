package room

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"

	"github.com/sras1599/wordit/backend/config"
)

// Sentinel errors returned by Join and StartGame.
var (
	ErrRoomNotFound        = errors.New("room not found")
	ErrRoomIdentifierTaken = errors.New("room code or invite token already in use")
	ErrPlayerDuplicate     = errors.New("player already in room")
	ErrNotHost             = errors.New("only the host can start the game")
	ErrGameAlreadyStarted  = errors.New("game already in progress")
	ErrNotEnoughPlayers    = errors.New("at least 2 players are required to start")
	ErrPlayerNotFound      = errors.New("player not found")
	ErrInvalidWordLengths  = errors.New("choose positive word lengths before starting")
	ErrNotEnoughCards      = errors.New("not enough cards for these word lengths and player count")
)

// --- Domain types ---

type Variation struct {
	WordLengths []int
}

type Card struct {
	ID     string
	Letter string
}

type WordSlot struct {
	SlotIndex int
	Card      *Card
}

type WordRow struct {
	TargetLength int
	Slots        []WordSlot
	IsComplete   bool
}

type WordBoard struct {
	Rows        []WordRow
	AllComplete bool
}

type TurnPhase string

const (
	TurnPhaseIdle    TurnPhase = "idle"
	TurnPhaseDraw    TurnPhase = "draw"
	TurnPhaseArrange TurnPhase = "arrange"
)

type Turn struct {
	CurrentPlayerID string
	Phase           TurnPhase
	EndsAtUnixMs    int64
	Sequence        uint64
	DrawnCard       *Card
}

type Player struct {
	ID            string
	Name          string
	Hand          []Card
	WordBoard     WordBoard
	BoardRevision uint64
	IsConnected   bool
}

type GamePhase string

const (
	GamePhaseWaiting  GamePhase = "waiting"
	GamePhasePlaying  GamePhase = "playing"
	GamePhaseFinished GamePhase = "finished"
)

type GameState struct {
	RoomCode       string
	InviteToken    string `json:"-"`
	Variation      Variation
	Players        []Player
	DrawPileCount  int
	DiscardPileTop *Card
	Turn           Turn
	Phase          GamePhase
	WinnerID       *string
	TurnDurationMs int

	// Internal server-side state — never sent to clients.
	DrawPile    []Card `json:"-"`
	DiscardPile []Card `json:"-"`
}

func (state *GameState) GetPlayer(playerId string) (*Player, error) {
	for i := range state.Players {
		if playerId == state.Players[i].ID {
			return &state.Players[i], nil
		}
	}

	return nil, ErrPlayerNotFound
}

func (state *GameState) validateLobbyHost(playerID string) error {
	if len(state.Players) == 0 || state.Players[0].ID != playerID {
		return ErrNotHost
	}
	if state.Phase != GamePhaseWaiting {
		return ErrGameAlreadyStarted
	}
	return nil
}

// ValidateStart checks whether playerID may transition a waiting room into play.
func ValidateStart(state *GameState, playerID string) error {
	if err := state.validateLobbyHost(playerID); err != nil {
		return err
	}
	if len(state.Players) < 2 {
		return ErrNotEnoughPlayers
	}
	return nil
}

// Store defines the persistence contract used by room orchestration and the
// HTTP/WebSocket layers. Concrete implementations live in infrastructure
// packages. A nil error from Get means the returned state is non-nil.
type Store interface {
	// Put inserts a room and reserves its invite token atomically.
	Put(state *GameState) error
	GetByInvite(token string) (*GameState, error)
	Get(roomCode string) (*GameState, error)
	UpdateGameState(roomCode string, mutateFn func(*GameState) error) (GameState, error)
	MarkPlayerConnected(roomCode, playerID string) (GameState, error)
	MarkPlayerDisconnected(roomCode, playerID string) (GameState, error)
	RemovePlayer(roomCode, playerID string) (GameState, bool, error)
	StartGame(roomCode, playerID string, drawPile []Card, endsAtUnixMs int64) (GameState, error)
	NextTurn(roomCode string, endsAtUnixMs int64) (GameState, error)
	UpdateLobbySettings(roomCode, playerID string, variation Variation, turnDurationMs int) (GameState, error)
	IsPlayerConnected(roomCode, playerID string) bool
}

// --- Room creation ---

const roomCodeAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

type Session struct {
	RoomCode    string `json:"roomCode"`
	PlayerID    string `json:"playerId"`
	InviteToken string `json:"inviteToken"`
}

// Create creates a waiting room and reserves its room code and invite token.
func Create(store Store, hostName string) (Session, error) {
	playerID, err := generateUUID()
	if err != nil {
		return Session{}, fmt.Errorf("generate player ID: %w", err)
	}

	state := &GameState{
		Variation:      Variation{WordLengths: append([]int(nil), config.Cfg.DefaultWordLengths...)},
		Players:        []Player{{ID: playerID, Name: hostName, Hand: []Card{}}},
		Phase:          GamePhaseWaiting,
		TurnDurationMs: config.Cfg.TurnDurationMS,
	}

	for range 8 {
		state.RoomCode, err = generateRoomCode()
		if err != nil {
			return Session{}, fmt.Errorf("generate room code: %w", err)
		}
		state.InviteToken, err = NewInviteToken()
		if err != nil {
			return Session{}, err
		}

		err = store.Put(state)
		if errors.Is(err, ErrRoomIdentifierTaken) {
			continue
		}
		if err != nil {
			return Session{}, fmt.Errorf("save room: %w", err)
		}
		return Session{state.RoomCode, playerID, state.InviteToken}, nil
	}

	return Session{}, fmt.Errorf("reserve room identifiers: %w", ErrRoomIdentifierTaken)
}

// NewInviteToken generates an opaque token. The store reserves it for a room.
func NewInviteToken() (string, error) {
	var token [8]byte
	if _, err := rand.Read(token[:]); err != nil {
		return "", fmt.Errorf("generate invite token: %w", err)
	}
	return hex.EncodeToString(token[:]), nil
}

// NewWordBoard builds an empty board from the provided variation info
func NewWordBoard(v Variation) WordBoard {
	rows := make([]WordRow, len(v.WordLengths))
	for i, length := range v.WordLengths {
		slots := make([]WordSlot, length)
		for j := range slots {
			slots[j] = WordSlot{SlotIndex: j}
		}
		rows[i] = WordRow{TargetLength: length, Slots: slots}
	}
	return WordBoard{Rows: rows}
}

// Join adds a player only while the room is waiting. When token is supplied,
// it must still match the room found by the invite lookup.
func Join(store Store, roomCode, token, playerName string) (Session, error) {
	playerID, err := generateUUID()
	if err != nil {
		return Session{}, fmt.Errorf("generate player ID: %w", err)
	}

	state, err := store.UpdateGameState(roomCode, func(state *GameState) error {
		if token != "" && token != state.InviteToken {
			return ErrRoomNotFound
		}
		switch state.Phase {
		case GamePhasePlaying:
			return ErrGameAlreadyStarted
		case GamePhaseWaiting:
		default:
			return ErrRoomNotFound
		}
		for _, player := range state.Players {
			if player.Name == playerName {
				return ErrPlayerDuplicate
			}
		}
		state.Players = append(state.Players, Player{ID: playerID, Name: playerName, Hand: []Card{}})
		return nil
	})
	if err != nil {
		return Session{}, err
	}
	return Session{state.RoomCode, playerID, state.InviteToken}, nil
}

// generateRoomCode returns a 6-character uppercase alphanumeric room code.
func generateRoomCode() (string, error) {
	b := make([]byte, 6)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	for i, c := range b {
		b[i] = roomCodeAlphabet[int(c)%len(roomCodeAlphabet)]
	}
	return string(b), nil
}

// generateUUID returns a random UUID v4 string.
func generateUUID() (string, error) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	b[6] = (b[6] & 0x0f) | 0x40 // version 4
	b[8] = (b[8] & 0x3f) | 0x80 // variant bits
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:]), nil
}
