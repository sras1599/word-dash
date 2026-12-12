package memory

import (
	"fmt"
	"slices"
	"sync"

	"github.com/sras1599/wordit/backend/internal/room"
)

// Store is an in-memory implementation of room.Store.
type Store struct {
	mu      sync.RWMutex
	rooms   map[string]*room.GameState
	invites map[string]string
}

var _ room.Store = (*Store)(nil)

func NewStore() *Store {
	return &Store{rooms: make(map[string]*room.GameState), invites: make(map[string]string)}
}

func (s *Store) Put(state *room.GameState) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, exists := s.rooms[state.RoomCode]; exists {
		return room.ErrRoomIdentifierTaken
	}
	if state.InviteToken != "" {
		if _, exists := s.invites[state.InviteToken]; exists {
			return room.ErrRoomIdentifierTaken
		}
		s.invites[state.InviteToken] = state.RoomCode
	}
	stored := copyState(state)
	s.rooms[state.RoomCode] = &stored
	return nil
}

func (s *Store) Get(roomCode string) (*room.GameState, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	state, ok := s.rooms[roomCode]
	if !ok {
		return nil, room.ErrRoomNotFound
	}
	snapshot := copyState(state)
	return &snapshot, nil
}

func (s *Store) GetByInvite(token string) (*room.GameState, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	code, ok := s.invites[token]
	if !ok {
		return nil, room.ErrRoomNotFound
	}
	snapshot := copyState(s.rooms[code])
	return &snapshot, nil
}

func (s *Store) UpdateGameState(roomCode string, mutateFn func(*room.GameState) error) (room.GameState, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, ok := s.rooms[roomCode]
	if !ok {
		return room.GameState{}, fmt.Errorf("%w: %s", room.ErrRoomNotFound, roomCode)
	}
	updated := copyState(state)
	if err := mutateFn(&updated); err != nil {
		return room.GameState{}, err
	}
	s.rooms[roomCode] = &updated
	return copyState(&updated), nil
}

func (s *Store) mutatePlayer(roomCode, playerID string, mutateFn func(*room.Player) error) (room.GameState, error) {
	state, ok := s.rooms[roomCode]
	if !ok {
		return room.GameState{}, fmt.Errorf("%w: %s", room.ErrRoomNotFound, roomCode)
	}
	for i := range state.Players {
		if state.Players[i].ID == playerID {
			if err := mutateFn(&state.Players[i]); err != nil {
				return room.GameState{}, err
			}
			return copyState(state), nil
		}
	}
	return room.GameState{}, fmt.Errorf("%w: %s", room.ErrPlayerNotFound, playerID)
}

// MarkPlayerConnected sets the given player's IsConnected flag to true and
// returns a copy of the game state as it stands after the update.
func (s *Store) MarkPlayerConnected(roomCode, playerID string) (room.GameState, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.mutatePlayer(roomCode, playerID, func(p *room.Player) error {
		p.IsConnected = true
		return nil
	})
}

// MarkPlayerDisconnected sets the given player's IsConnected flag to false and
// returns a copy of the updated room.
func (s *Store) MarkPlayerDisconnected(roomCode, playerID string) (room.GameState, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.mutatePlayer(roomCode, playerID, func(p *room.Player) error {
		p.IsConnected = false
		return nil
	})
}

// RemovePlayer removes the given player from the room. If the room becomes
// empty, it is deleted from the store and roomDeleted is returned as true.
func (s *Store) RemovePlayer(roomCode, playerID string) (state room.GameState, roomDeleted bool, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	roomState, ok := s.rooms[roomCode]
	if !ok {
		return room.GameState{}, false, room.ErrRoomNotFound
	}

	if roomState.Phase != room.GamePhaseWaiting {
		return room.GameState{}, false, room.ErrGameAlreadyStarted
	}

	playerIndex := -1
	for i := range roomState.Players {
		if roomState.Players[i].ID == playerID {
			playerIndex = i
			break
		}
	}
	if playerIndex == -1 {
		return room.GameState{}, false, room.ErrPlayerNotFound
	}

	if roomState.RoomMode() == room.ModeBot {
		if roomState.Players[playerIndex].IsBot {
			return room.GameState{}, false, room.ErrBotRoomJoinForbidden
		}
		delete(s.rooms, roomCode)
		delete(s.invites, roomState.InviteToken)
		return room.GameState{RoomCode: roomCode}, true, nil
	}

	roomState.Players = append(roomState.Players[:playerIndex], roomState.Players[playerIndex+1:]...)
	if len(roomState.Players) == 0 {
		delete(s.rooms, roomCode)
		delete(s.invites, roomState.InviteToken)
		return room.GameState{RoomCode: roomCode}, true, nil
	}

	return copyState(roomState), false, nil
}

// StartGame initializes the round inside the store's update operation.
func (s *Store) StartGame(roomCode, playerID string, drawPile []room.Card, endsAtUnixMs int64) (room.GameState, error) {
	return s.UpdateGameState(roomCode, func(state *room.GameState) error {
		return state.StartGame(playerID, drawPile, endsAtUnixMs)
	})
}

// NextTurn rotates the turn, resets the phase, and stores the supplied deadline.
func (s *Store) NextTurn(roomCode string, endsAtUnixMs int64) (room.GameState, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, ok := s.rooms[roomCode]
	if !ok {
		return room.GameState{}, fmt.Errorf("%w: %s", room.ErrRoomNotFound, roomCode)
	}
	if err := state.AdvanceTurn(endsAtUnixMs); err != nil {
		return room.GameState{}, err
	}
	return copyState(state), nil
}

// UpdateLobbySettings saves the host's choices while the room is waiting.
func (s *Store) UpdateLobbySettings(roomCode, playerID string, variation room.Variation, turnDurationMs int) (room.GameState, error) {
	return s.UpdateGameState(roomCode, func(state *room.GameState) error {
		return state.SetLobbySettings(playerID, variation, turnDurationMs)
	})
}

// IsPlayerConnected reports whether the given player is currently marked as
// connected in the given room. Returns false if the room or player is not found.
func (s *Store) IsPlayerConnected(roomCode, playerID string) bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	state, ok := s.rooms[roomCode]
	if !ok {
		return false
	}
	for _, p := range state.Players {
		if p.ID == playerID {
			return p.IsConnected
		}
	}
	return false
}

func copyState(state *room.GameState) room.GameState {
	snapshot := *state
	snapshot.Variation.WordLengths = slices.Clone(state.Variation.WordLengths)
	snapshot.Players = slices.Clone(state.Players)
	for i := range snapshot.Players {
		player := &snapshot.Players[i]
		player.Hand = slices.Clone(player.Hand)
		player.WordBoard.Rows = slices.Clone(player.WordBoard.Rows)
		for j := range player.WordBoard.Rows {
			row := &player.WordBoard.Rows[j]
			row.Slots = slices.Clone(row.Slots)
			for k := range row.Slots {
				row.Slots[k].Card = copyPointer(row.Slots[k].Card)
			}
		}
	}
	snapshot.DrawPile = slices.Clone(state.DrawPile)
	snapshot.DiscardPile = slices.Clone(state.DiscardPile)
	snapshot.DiscardPileTop = copyPointer(state.DiscardPileTop)
	snapshot.Turn.DrawnCard = copyPointer(state.Turn.DrawnCard)
	snapshot.WinnerID = copyPointer(state.WinnerID)
	return snapshot
}

func copyPointer[T any](value *T) *T {
	if value == nil {
		return nil
	}
	copy := *value
	return &copy
}

func (s *Store) DeleteMatch(code string, match uint64) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	state, ok := s.rooms[code]
	if !ok {
		return room.ErrRoomNotFound
	}
	if state.Phase != room.GamePhasePlaying || state.MatchID != match {
		return room.ErrGameNotFinished
	}
	delete(s.invites, state.InviteToken)
	delete(s.rooms, code)
	return nil
}
