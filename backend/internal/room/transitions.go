package room

import "fmt"

// SetLobbySettings changes the settings while the host is still in the lobby.
func (state *GameState) SetLobbySettings(playerID string, variation Variation, turnDurationMs int) error {
	if err := state.validateLobbyHost(playerID); err != nil {
		return err
	}

	state.Variation = variation
	state.TurnDurationMs = turnDurationMs
	return nil
}

// StartGame deals a pre-shuffled deck and sets the first turn.
// It checks the deck before changing any player or room state.
func (state *GameState) StartGame(playerID string, deck []Card, endsAtUnixMs int64) error {
	if err := ValidateStart(state, playerID); err != nil {
		return err
	}
	if len(state.Variation.WordLengths) == 0 {
		return ErrInvalidWordLengths
	}

	maxHandSize := len(deck) / len(state.Players)
	handSize := 0
	for _, length := range state.Variation.WordLengths {
		if length <= 0 {
			return ErrInvalidWordLengths
		}
		if length > maxHandSize-handSize {
			return ErrNotEnoughCards
		}
		handSize += length
	}

	for i := range state.Players {
		start := i * handSize
		hand := make([]Card, handSize)
		copy(hand, deck[start:start+handSize])
		state.Players[i].Hand = hand
		state.Players[i].WordBoard = NewWordBoard(state.Variation)
	}

	remaining := deck[len(state.Players)*handSize:]
	state.DrawPile = make([]Card, len(remaining))
	copy(state.DrawPile, remaining)
	state.DiscardPile = []Card{}
	state.DrawPileCount = len(remaining)
	state.DiscardPileTop = nil
	state.Turn = Turn{
		CurrentPlayerID: state.Players[0].ID,
		Phase:           TurnPhaseDraw,
		EndsAtUnixMs:    endsAtUnixMs,
		Sequence:        1,
	}
	state.Phase = GamePhasePlaying
	return nil
}

// AdvanceTurn rotates to the next player and sets their draw deadline.
func (state *GameState) AdvanceTurn(endsAtUnixMs int64) error {
	for i, player := range state.Players {
		if player.ID != state.Turn.CurrentPlayerID {
			continue
		}
		nextPlayer := state.Players[(i+1)%len(state.Players)]
		state.Turn = Turn{
			CurrentPlayerID: nextPlayer.ID,
			Phase:           TurnPhaseDraw,
			EndsAtUnixMs:    endsAtUnixMs,
			Sequence:        state.Turn.Sequence + 1,
		}
		return nil
	}
	return fmt.Errorf("current player not found in room %s", state.RoomCode)
}
