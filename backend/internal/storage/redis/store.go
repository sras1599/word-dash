package redis

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	goredis "github.com/redis/go-redis/v9"
	"github.com/sras1599/wordit/backend/internal/room"
)

const roomKeyPrefix = "room:"

func inviteKey(token string) string {
	return "invite:" + token
}

// Store persists room state in Redis.
type Store struct {
	client     *goredis.Client
	recovering []string
}

func (s *Store) RecoveringRooms() []string { return s.recovering }

var _ room.Store = (*Store)(nil)

func NewStore(client *goredis.Client) *Store {
	return &Store{client: client}
}

func roomKey(roomCode string) string {
	return roomKeyPrefix + roomCode
}

type persistedGameState struct {
	SavedAt        int64          `json:"savedAt"`
	Recovery       room.Recovery  `json:"recovery"`
	InviteToken    string         `json:"inviteToken,omitempty"`
	Mode           room.Mode      `json:"mode"`
	MatchID        uint64         `json:"matchId"`
	RoomCode       string         `json:"roomCode"`
	Variation      room.Variation `json:"variation"`
	Players        []room.Player  `json:"players"`
	DrawPileCount  int            `json:"drawPileCount"`
	DiscardPileTop *room.Card     `json:"discardPileTop"`
	Turn           room.Turn      `json:"turn"`
	Phase          room.GamePhase `json:"phase"`
	WinnerID       *string        `json:"winnerId"`
	TurnDurationMs int            `json:"turnDurationMs"`
	DrawPile       []room.Card    `json:"drawPile"`
	DiscardPile    []room.Card    `json:"discardPile"`
}

func encodeGameState(state *room.GameState) ([]byte, error) {
	if state == nil {
		return nil, errors.New("room state is nil")
	}
	payload := persistedGameState{
		SavedAt:        time.Now().UnixMilli(),
		Recovery:       state.Recovery,
		InviteToken:    state.InviteToken,
		RoomCode:       state.RoomCode,
		Mode:           state.RoomMode(),
		MatchID:        state.MatchID,
		Variation:      state.Variation,
		Players:        state.Players,
		DrawPileCount:  state.DrawPileCount,
		DiscardPileTop: state.DiscardPileTop,
		Turn:           state.Turn,
		Phase:          state.Phase,
		WinnerID:       state.WinnerID,
		TurnDurationMs: state.TurnDurationMs,
		DrawPile:       append([]room.Card(nil), state.DrawPile...),
		DiscardPile:    append([]room.Card(nil), state.DiscardPile...),
	}
	return json.Marshal(payload)
}

func decodeGameState(data []byte) (*room.GameState, error) {
	var payload persistedGameState
	if err := json.Unmarshal(data, &payload); err != nil {
		return nil, err
	}
	state := &room.GameState{
		Recovery:       payload.Recovery,
		InviteToken:    payload.InviteToken,
		RoomCode:       payload.RoomCode,
		Mode:           payload.Mode,
		MatchID:        payload.MatchID,
		Variation:      payload.Variation,
		Players:        payload.Players,
		DrawPileCount:  len(payload.DrawPile),
		DiscardPileTop: payload.DiscardPileTop,
		Turn:           payload.Turn,
		Phase:          payload.Phase,
		WinnerID:       payload.WinnerID,
		TurnDurationMs: payload.TurnDurationMs,
		DrawPile:       append([]room.Card(nil), payload.DrawPile...),
		DiscardPile:    append([]room.Card(nil), payload.DiscardPile...),
	}
	if state.DiscardPileTop == nil && len(state.DiscardPile) > 0 {
		top := state.DiscardPile[len(state.DiscardPile)-1]
		state.DiscardPileTop = &top
	}
	return state, nil
}

func (s *Store) Put(state *room.GameState) error {
	if s == nil || s.client == nil {
		return errors.New("redis client is nil")
	}
	data, err := encodeGameState(state)
	if err != nil {
		return fmt.Errorf("encode room %s: %w", state.RoomCode, err)
	}
	ctx := context.Background()
	key := roomKey(state.RoomCode)
	keys := []string{key}
	if state.InviteToken != "" {
		keys = append(keys, inviteKey(state.InviteToken))
	}
	err = s.client.Watch(ctx, func(tx *goredis.Tx) error {
		count, err := tx.Exists(ctx, keys...).Result()
		if err != nil {
			return err
		}
		if count != 0 {
			return room.ErrRoomIdentifierTaken
		}
		_, err = tx.TxPipelined(ctx, func(pipe goredis.Pipeliner) error {
			pipe.Set(ctx, key, data, 0)
			if state.InviteToken != "" {
				pipe.Set(ctx, inviteKey(state.InviteToken), state.RoomCode, 0)
			}
			return nil
		})
		return err
	}, keys...)
	if errors.Is(err, goredis.TxFailedErr) {
		return room.ErrRoomIdentifierTaken
	}
	return err
}

func (s *Store) Get(roomCode string) (*room.GameState, error) {
	if s == nil || s.client == nil {
		return nil, errors.New("redis client is nil")
	}
	data, err := s.client.Get(context.Background(), roomKey(roomCode)).Bytes()
	if err != nil {
		if errors.Is(err, goredis.Nil) {
			return nil, fmt.Errorf("%w: %s", room.ErrRoomNotFound, roomCode)
		}
		return nil, fmt.Errorf("load room %s: %w", roomCode, err)
	}
	state, err := decodeGameState(data)
	if err != nil {
		return nil, fmt.Errorf("decode room %s: %w", roomCode, err)
	}
	return state, nil
}

func (s *Store) GetByInvite(token string) (*room.GameState, error) {
	if s == nil || s.client == nil {
		return nil, errors.New("redis client is nil")
	}
	code, err := s.client.Get(context.Background(), inviteKey(token)).Result()
	if errors.Is(err, goredis.Nil) {
		return nil, room.ErrRoomNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("load invite: %w", err)
	}
	state, err := s.Get(code)
	if err != nil {
		return nil, err
	}
	if state.InviteToken != token {
		return nil, room.ErrRoomNotFound
	}
	return state, nil
}

func (s *Store) mutate(roomCode string, mutateFn func(state *room.GameState) (room.GameState, bool, error)) (room.GameState, error) {
	if s == nil || s.client == nil {
		return room.GameState{}, errors.New("redis client is nil")
	}
	key := roomKey(roomCode)
	ctx := context.Background()
	var result room.GameState

	for attempts := 0; attempts < 8; attempts++ {
		err := s.client.Watch(ctx, func(tx *goredis.Tx) error {
			data, err := tx.Get(ctx, key).Bytes()
			if err != nil {
				if errors.Is(err, goredis.Nil) {
					return fmt.Errorf("%w: %s", room.ErrRoomNotFound, roomCode)
				}
				return fmt.Errorf("load room %s: %w", roomCode, err)
			}

			state, err := decodeGameState(data)
			if err != nil {
				return fmt.Errorf("decode room %s: %w", roomCode, err)
			}

			updated, deleteRoom, err := mutateFn(state)
			if err != nil {
				return err
			}
			result = updated

			_, err = tx.TxPipelined(ctx, func(pipe goredis.Pipeliner) error {
				if deleteRoom {
					pipe.Del(ctx, key)
					if state.InviteToken != "" {
						pipe.Del(ctx, inviteKey(state.InviteToken))
					}
					return nil
				}

				encoded, err := encodeGameState(state)
				if err != nil {
					return err
				}
				pipe.Set(ctx, key, encoded, goredis.KeepTTL)
				return nil
			})
			return err
		}, key)
		if err == goredis.TxFailedErr {
			continue
		}
		if err != nil {
			return room.GameState{}, err
		}
		return result, nil
	}

	return room.GameState{}, fmt.Errorf("update room %s: too much contention", roomCode)
}

func (s *Store) mutatePlayer(roomCode, playerID string, mutateFn func(*room.Player) error) (room.GameState, error) {
	return s.mutate(roomCode, func(state *room.GameState) (room.GameState, bool, error) {
		for i := range state.Players {
			if state.Players[i].ID == playerID {
				if err := mutateFn(&state.Players[i]); err != nil {
					return room.GameState{}, false, err
				}
				return *state, false, nil
			}
		}
		return room.GameState{}, false, fmt.Errorf("%w: %s", room.ErrPlayerNotFound, playerID)
	})
}

func (s *Store) UpdateGameState(roomCode string, mutateFn func(*room.GameState) error) (room.GameState, error) {
	return s.mutate(roomCode, func(state *room.GameState) (room.GameState, bool, error) {
		if err := mutateFn(state); err != nil {
			return room.GameState{}, false, err
		}
		return *state, false, nil
	})
}

// MarkPlayerConnected sets the given player's IsConnected flag to true and
// returns a shallow copy of the game state as it stands after the update.
func (s *Store) MarkPlayerConnected(roomCode, playerID string) (room.GameState, error) {
	return s.mutatePlayer(roomCode, playerID, func(p *room.Player) error {
		p.IsConnected = true
		return nil
	})
}

// MarkPlayerDisconnected sets the given player's IsConnected flag to false and
// returns a shallow copy of the updated room.
func (s *Store) MarkPlayerDisconnected(roomCode, playerID string) (room.GameState, error) {
	return s.mutatePlayer(roomCode, playerID, func(p *room.Player) error {
		p.IsConnected = false
		return nil
	})
}

// RemovePlayer removes a waiting player and deletes the room and invite if empty.
func (s *Store) RemovePlayer(roomCode, playerID string) (room.GameState, bool, error) {
	state, err := s.mutate(roomCode, func(state *room.GameState) (room.GameState, bool, error) {
		if state.Phase != room.GamePhaseWaiting {
			return room.GameState{}, false, room.ErrGameAlreadyStarted
		}
		for i := range state.Players {
			if state.Players[i].ID == playerID {
				if state.RoomMode() == room.ModeBot {
					if state.Players[i].IsBot {
						return room.GameState{}, false, room.ErrBotRoomJoinForbidden
					}
					return room.GameState{RoomCode: roomCode}, true, nil
				}
				state.Players = append(state.Players[:i], state.Players[i+1:]...)
				return *state, len(state.Players) == 0, nil
			}
		}
		return room.GameState{}, false, room.ErrPlayerNotFound
	})
	return state, err == nil && len(state.Players) == 0, err
}

// StartGame initializes the round inside the store's update operation.
func (s *Store) StartGame(roomCode, playerID string, drawPile []room.Card, endsAtUnixMs int64) (room.GameState, error) {
	return s.UpdateGameState(roomCode, func(state *room.GameState) error {
		return state.StartGame(playerID, drawPile, endsAtUnixMs)
	})
}

// NextTurn rotates the turn, resets the phase, and stores the supplied deadline.
func (s *Store) NextTurn(roomCode string, endsAtUnixMs int64) (room.GameState, error) {
	return s.UpdateGameState(roomCode, func(state *room.GameState) error {
		return state.AdvanceTurn(endsAtUnixMs)
	})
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
	state, err := s.Get(roomCode)
	if err != nil {
		return false
	}
	for _, p := range state.Players {
		if p.ID == playerID {
			return p.IsConnected
		}
	}
	return false
}

// ResetConnections clears saved connections and assigns invite tokens to rooms
// created before invites were available. It runs at server startup.
func (s *Store) ResetConnections(ctx context.Context) error {
	if s == nil || s.client == nil {
		return errors.New("redis client is nil")
	}
	iter := s.client.Scan(ctx, 0, roomKeyPrefix+"*", 0).Iterator()
	for iter.Next(ctx) {
		key := iter.Val()
		for attempt := 1; ; attempt++ {
			err := s.client.Watch(ctx, func(tx *goredis.Tx) error {
				return resetRoom(ctx, tx, key, &s.recovering)
			}, key)
			if err == nil {
				break
			}
			if attempt < 8 && (errors.Is(err, goredis.TxFailedErr) || errors.Is(err, room.ErrRoomIdentifierTaken)) {
				continue
			}
			return fmt.Errorf("reset room %s: %w", key, err)
		}
	}
	return iter.Err()
}

func resetRoom(ctx context.Context, tx *goredis.Tx, key string, recovering ...*[]string) error {
	data, err := tx.Get(ctx, key).Bytes()
	if errors.Is(err, goredis.Nil) {
		return nil
	}
	if err != nil {
		return err
	}
	state, err := decodeGameState(data)
	if err != nil {
		return err
	}
	if state.RoomMode() == room.ModeBot && state.Phase == room.GamePhaseWaiting {
		_, err := tx.TxPipelined(ctx, func(pipe goredis.Pipeliner) error {
			pipe.Del(ctx, key)
			if state.InviteToken != "" {
				pipe.Del(ctx, inviteKey(state.InviteToken))
			}
			return nil
		})
		return err
	}
	for i := range state.Players {
		state.Players[i].IsConnected = state.Players[i].IsBot
	}

	if state.Phase == room.GamePhasePlaying {
		now := time.Now().UnixMilli()
		var checkpoint struct {
			SavedAt int64 `json:"savedAt"`
		}
		if err := json.Unmarshal(data, &checkpoint); err != nil {
			return err
		}
		freezeAt := checkpoint.SavedAt
		if freezeAt <= 0 || freezeAt > now {
			freezeAt = now
		}
		state.RefreshClocks(freezeAt)
		state.Recovery.EmptyUntil = now + state.EmptyWindowMs()
		if len(recovering) > 0 {
			*recovering[0] = append(*recovering[0], state.RoomCode)
		}
	}
	var newInviteKey string
	var expiration time.Duration
	if state.InviteToken == "" && state.RoomMode() == room.ModeFriends {
		state.InviteToken, err = room.NewInviteToken()
		if err != nil {
			return err
		}
		newInviteKey = inviteKey(state.InviteToken)
		if err := tx.Watch(ctx, newInviteKey).Err(); err != nil {
			return err
		}
		count, err := tx.Exists(ctx, newInviteKey).Result()
		if err != nil {
			return err
		}
		if count != 0 {
			return room.ErrRoomIdentifierTaken
		}
		expiration, err = tx.PExpireTime(ctx, key).Result()
		if err != nil {
			return err
		}
	}

	encoded, err := encodeGameState(state)
	if err != nil {
		return err
	}
	_, err = tx.TxPipelined(ctx, func(pipe goredis.Pipeliner) error {
		pipe.Set(ctx, key, encoded, goredis.KeepTTL)
		if newInviteKey != "" {
			pipe.Set(ctx, newInviteKey, state.RoomCode, 0)
			if expiration > 0 {
				pipe.PExpireAt(ctx, newInviteKey, time.UnixMilli(expiration.Milliseconds()))
			}
		}
		return nil
	})
	return err
}

func (s *Store) DeleteMatch(code string, match uint64) error {
	_, err := s.mutate(code, func(state *room.GameState) (room.GameState, bool, error) {
		if state.Phase != room.GamePhasePlaying || state.MatchID != match {
			return room.GameState{}, false, room.ErrGameNotFinished
		}
		return *state, true, nil
	})
	return err
}

// Checkpoint clocks even during turns without gameplay events. A crash can
// restore at most one checkpoint interval of previously consumed time.
func (s *Store) Checkpoint(code string, match uint64) error {
	_, err := s.UpdateGameState(code, func(current *room.GameState) error {
		if current.MatchID != match || current.Phase != room.GamePhasePlaying {
			return room.ErrGameNotFinished
		}
		return nil
	})
	return err
}
