package room

import "fmt"

const (
	MinTurnDurationMs = 60_000
	MaxTurnDurationMs = 300_000
)

// SetLobbySettings changes the settings while the host is still in the lobby.
func (state *GameState) SetLobbySettings(playerID string, variation Variation, turnDurationMs int) error {
	if err := state.validateLobbyHost(playerID); err != nil {
		return err
	}

	state.Variation = variation
	state.TurnDurationMs = turnDurationMs
	return nil
}

// SetBotDifficulty applies a host's choice to one bot or the whole roster of bots.
func (state *GameState) SetBotDifficulty(hostID string, botID *string, difficulty BotDifficulty) error {
	if state.RoomMode() != ModeBot {
		return ErrBotRoomRequired
	}
	if err := state.validateLobbyHost(hostID); err != nil {
		return err
	}
	switch difficulty {
	case BotEasy, BotMedium, BotHard:
	default:
		return ErrInvalidBotDifficulty
	}
	if botID != nil {
		player, err := state.GetPlayer(*botID)
		if err != nil || !player.IsBot {
			return ErrBotNotFound
		}
		player.BotDifficulty = difficulty
		return nil
	}
	for i := range state.Players {
		if state.Players[i].IsBot {
			state.Players[i].BotDifficulty = difficulty
		}
	}
	return nil
}

// Restart returns friends to the lobby or deals another match in a bot room.
func (state *GameState) Restart(playerID string, deck []Card, endsAtUnixMs int64) error {
	if len(state.Players) == 0 || state.Players[0].ID != playerID || state.Players[0].IsBot {
		return ErrNotHost
	}
	if state.Phase != GamePhaseFinished {
		return ErrGameNotFinished
	}
	if state.RoomMode() == ModeBot {
		return state.deal(deck, endsAtUnixMs)
	}

	players := make([]Player, 0, len(state.Players))
	for _, player := range state.Players {
		if player.IsConnected || player.ID == playerID {
			player.Hand = nil
			player.WordBoard = WordBoard{}
			player.BoardRevision = 0
			players = append(players, player)
		}
	}
	state.Players = players
	state.Recovery = Recovery{}
	state.WinnerID = nil
	state.DrawPile = nil
	state.DrawPileCount = 0
	state.DiscardPile = nil
	state.DiscardPileTop = nil
	state.Turn = Turn{Phase: TurnPhaseIdle}
	state.Phase = GamePhaseWaiting
	return nil
}

// StartGame deals a pre-shuffled deck and sets the first turn.
// It checks the deck before changing any player or room state.
func (state *GameState) StartGame(playerID string, deck []Card, endsAtUnixMs int64) error {
	if err := ValidateStart(state, playerID); err != nil {
		return err
	}
	return state.deal(deck, endsAtUnixMs)
}

// StartLobbyGame deals a match only after every human in the live lobby is connected.
func (state *GameState) StartLobbyGame(playerID string, deck []Card, endsAtUnixMs int64) error {
	if err := ValidateStart(state, playerID); err != nil {
		return err
	}
	for _, player := range state.Players {
		if !player.IsBot && !player.IsConnected {
			return ErrPlayersOffline
		}
	}
	return state.deal(deck, endsAtUnixMs)
}

func (state *GameState) deal(deck []Card, endsAtUnixMs int64) error {
	if len(state.Players) < 2 {
		return ErrNotEnoughPlayers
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
		state.Players[i].Interrupted = false
		state.Players[i].OfflineUsed, state.Players[i].OfflineSince = 0, 0
		state.Players[i].Hand = hand
		state.Players[i].BoardRevision = 0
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
	state.Recovery = Recovery{}
	state.WinnerID = nil
	state.MatchID++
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
