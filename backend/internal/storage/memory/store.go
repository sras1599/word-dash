package memory

import (
	"fmt"
	"sync"

	"github.com/sras1599/wordit/backend/internal/room"
)

// Store is an in-memory implementation of room.Store.
type Store struct {
	mu    sync.RWMutex
	rooms map[string]*room.GameState
}

var _ room.Store = (*Store)(nil)

func NewStore() *Store {
	return &Store{rooms: make(map[string]*room.GameState)}
}

func (s *Store) Put(state *room.GameState) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.rooms[state.RoomCode] = state
	return nil
}

func (s *Store) Get(roomCode string) (*room.GameState, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	state, ok := s.rooms[roomCode]
	if !ok {
		return nil, room.ErrRoomNotFound
	}
	return state, nil
}

func (s *Store) UpdateGameState(roomCode string, mutateFn func(*room.GameState) error) (room.GameState, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, ok := s.rooms[roomCode]
	if !ok {
		return room.GameState{}, fmt.Errorf("%w: %s", room.ErrRoomNotFound, roomCode)
	}
	if err := mutateFn(state); err != nil {
		return room.GameState{}, err
	}
	return *state, nil
}

func (s *Store) mutatePlayer(roomCode, playerID string, mutateFn func(*room.Player) error) (room.GameState, error) {
	state, ok := s.rooms[roomCode]
	if !ok {
		return room.GameState{}, fmt.Errorf("room %s not found", roomCode)
	}
	for i := range state.Players {
		if state.Players[i].ID == playerID {
			if err := mutateFn(&state.Players[i]); err != nil {
				return room.GameState{}, err
			}
			return *state, nil
		}
	}
	return room.GameState{}, fmt.Errorf("player %s not found in room %s", playerID, roomCode)
}

// MarkPlayerConnected sets the given player's IsConnected flag to true and
// returns a shallow copy of the game state as it stands after the update.
func (s *Store) MarkPlayerConnected(roomCode, playerID string) (room.GameState, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.mutatePlayer(roomCode, playerID, func(p *room.Player) error {
		p.IsConnected = true
		return nil
	})
}

// MarkPlayerDisconnected sets the given player's IsConnected flag to false and
// returns a shallow copy of the updated room.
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
		return room.GameState{}, false, fmt.Errorf("room %s not found", roomCode)
	}

	playerIndex := -1
	for i := range roomState.Players {
		if roomState.Players[i].ID == playerID {
			playerIndex = i
			break
		}
	}
	if playerIndex == -1 {
		return room.GameState{}, false, fmt.Errorf("player %s not found in room %s", playerID, roomCode)
	}

	roomState.Players = append(roomState.Players[:playerIndex], roomState.Players[playerIndex+1:]...)
	if len(roomState.Players) == 0 {
		delete(s.rooms, roomCode)
		return room.GameState{RoomCode: roomCode}, true, nil
	}

	return *roomState, false, nil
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
		return room.GameState{}, fmt.Errorf("room %s not found", roomCode)
	}
	if err := state.AdvanceTurn(endsAtUnixMs); err != nil {
		return room.GameState{}, err
	}
	return *state, nil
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
