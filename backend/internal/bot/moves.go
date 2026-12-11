package bot

import (
	"context"
	"math/rand/v2"

	"github.com/sras1599/wordit/backend/internal/room"
)

type Placement struct {
	CardID  string
	Row     int
	Slot    int
	Unplace bool
}

// NextPlacement keeps matching letters in place and uses a specific owned card
// for the next mismatch. Moving from the board uses the game's swap behavior.
func (plan Plan) NextPlacement(difficulty room.BotDifficulty, view View) (Placement, bool) {
	lockComplete := difficulty == room.BotEasy || difficulty == room.BotMedium
	for row, word := range plan.words {
		if lockComplete && view.Board.Rows[row].IsComplete {
			continue
		}
		for slot := range len(word) {
			current := view.Board.Rows[row].Slots[slot].Card
			if current != nil && cardLetter(current.Letter) == word[slot] {
				continue
			}
			for _, card := range view.Hand {
				if cardLetter(card.Letter) == word[slot] {
					return Placement{CardID: card.ID, Row: row, Slot: slot}, true
				}
			}
			if difficulty == room.BotEasy {
				continue
			}
			for fromRow, source := range view.Board.Rows {
				if lockComplete && source.IsComplete {
					continue
				}
				for fromSlot, sourceSlot := range source.Slots {
					card := sourceSlot.Card
					if card == nil || cardLetter(card.Letter) != word[slot] {
						continue
					}
					target := plan.words[fromRow]
					if fromSlot < len(target) && target[fromSlot] == word[slot] {
						continue
					}
					return Placement{CardID: card.ID, Row: row, Slot: slot}, true
				}
			}
		}
	}
	for row, clear := range plan.clear {
		if !clear {
			continue
		}
		for slot, cell := range view.Board.Rows[row].Slots {
			if cell.Card != nil {
				return Placement{Row: row, Slot: slot, Unplace: true}, true
			}
		}
	}
	return Placement{}, false
}

// WinsAfter reports whether a placement would win with the current board.
func (index *Index) WinsAfter(view View, move Placement) bool {
	sourceRow, sourceSlot := -1, -1
	var letter byte
	for _, card := range view.Hand {
		if card.ID == move.CardID {
			letter = cardLetter(card.Letter)
			break
		}
	}
	if letter == 0 {
		for row, wordRow := range view.Board.Rows {
			for slot, cell := range wordRow.Slots {
				if cell.Card != nil && cell.Card.ID == move.CardID {
					sourceRow, sourceSlot = row, slot
					letter = cardLetter(cell.Card.Letter)
				}
			}
		}
	}
	dest := view.Board.Rows[move.Row].Slots[move.Slot].Card
	for row, wordRow := range view.Board.Rows {
		if row != move.Row && row != sourceRow {
			if !wordRow.IsComplete {
				return false
			}
			continue
		}
		text := []byte(rowText(wordRow))
		if row == sourceRow {
			text[sourceSlot] = 0
			if dest != nil {
				text[sourceSlot] = cardLetter(dest.Letter)
			}
		}
		if row == move.Row {
			text[move.Slot] = letter
		}
		if _, valid := index.words[string(text)]; !valid {
			return false
		}
	}
	return true
}

func (index *Index) DrawSource(ctx context.Context, difficulty room.BotDifficulty, view View) string {
	if view.DrawPileCount == 0 {
		if view.DiscardTop != nil {
			return "discard"
		}
		return ""
	}
	if difficulty == room.BotEasy || view.DiscardTop == nil {
		return "draw"
	}
	ctx, cancel := context.WithTimeout(ctx, planningBudget)
	defer cancel()
	// Give both pools the same search budget so the discard does not win
	// the comparison merely because its search had more time.
	budget := min(planningBudget/2, remainingBudget(ctx)/2)
	baselineContext, stopBaseline := context.WithTimeout(ctx, budget)
	before := index.plan(baselineContext, difficulty, view).score
	stopBaseline()
	if before.rows == len(view.WordLengths) {
		return "draw"
	}
	view.Hand = append(append([]room.Card(nil), view.Hand...), *view.DiscardTop)
	discardContext, stopDiscard := context.WithTimeout(ctx, budget)
	after := index.plan(discardContext, difficulty, view).score
	stopDiscard()
	if after.rows > before.rows || after.rows == before.rows && after.placed > before.placed {
		return "discard"
	}
	if difficulty == room.BotHard && after.rows == before.rows && after.placed == before.placed && after.flexibility >= before.flexibility+4 {
		return "discard"
	}
	return "draw"
}

// Discard picks an owned card, preferring cards outside the chosen words.
func (index *Index) Discard(ctx context.Context, difficulty room.BotDifficulty, view View, plan Plan, urgent bool) string {
	candidates, pool := discardCandidates(view, plan, difficulty == room.BotHard)
	if len(candidates) == 0 {
		return ""
	}
	if difficulty == room.BotEasy || urgent {
		return candidates[rand.IntN(len(candidates))].card.ID
	}

	ctx, cancel := context.WithTimeout(ctx, planningBudget)
	defer cancel()
	best := candidates[0].card.ID
	bestScore := score{rows: -1}
	// Evaluate every spare card; divide the remaining search budget among them.
	for i, candidate := range candidates {
		if ctx.Err() != nil {
			break
		}
		remaining := pool
		if letter, ok := letterIndex(candidate.card.Letter); ok && remaining[letter] > 0 {
			remaining[letter]--
		}
		value := score{rows: plan.score.rows, placed: plan.score.placed, flexibility: flexibility(remaining)}
		if difficulty == room.BotHard {
			candidateContext, done := divideBudget(ctx, len(candidates)-i)
			outcome := index.solve(candidateContext, difficulty, withoutCard(view, candidate)).score
			done()
			value = outcome
			if index.completesOpponentRow(view, candidate.card.Letter) {
				value.flexibility -= 4
			}
		}
		if value.compare(bestScore) > 0 {
			best, bestScore = candidate.card.ID, value
		}
	}
	return best
}

type discardOption struct {
	card room.Card
	row  int
	slot int
}

func discardCandidates(view View, plan Plan, searchBoard bool) ([]discardOption, letters) {
	var pool letters
	var spare, board, fallback []discardOption
	// Reserve the cards in matching slots first, then reserve any additional
	// copies of their letters required by the plan.
	var needed letters
	for row, word := range plan.words {
		for slot := range len(word) {
			card := view.Board.Rows[row].Slots[slot].Card
			if card == nil || cardLetter(card.Letter) != word[slot] {
				needed[word[slot]-'a']++
			}
		}
	}
	for row, wordRow := range view.Board.Rows {
		for slot, cell := range wordRow.Slots {
			if cell.Card == nil {
				continue
			}
			option := discardOption{*cell.Card, row, slot}
			fallback = append(fallback, option)
			if wordRow.IsComplete || row < len(plan.words) && slot < len(plan.words[row]) && cardLetter(cell.Card.Letter) == plan.words[row][slot] {
				continue
			}
			if letter, ok := letterIndex(cell.Card.Letter); ok && needed[letter] > 0 {
				needed[letter]--
				continue
			}
			board = append(board, option)
			pool.add(cell.Card.Letter)
		}
	}
	for _, card := range view.Hand {
		option := discardOption{card: card, row: -1}
		if letter, ok := letterIndex(card.Letter); ok && needed[letter] > 0 {
			needed[letter]--
			continue
		}
		spare = append(spare, option)
		pool.add(card.Letter)
	}
	if searchBoard && len(board) > 0 {
		return append(spare, board...), pool
	}
	if len(spare) > 0 {
		return spare, pool
	}
	if len(view.Hand) > 0 {
		for _, card := range view.Hand {
			spare = append(spare, discardOption{card: card, row: -1})
			pool.add(card.Letter)
		}
		return spare, pool
	}
	if len(board) > 0 {
		return board, pool
	}
	return fallback, pool
}

func withoutCard(view View, option discardOption) View {
	if option.row < 0 {
		hand := make([]room.Card, 0, len(view.Hand)-1)
		for _, card := range view.Hand {
			if card.ID != option.card.ID {
				hand = append(hand, card)
			}
		}
		view.Hand = hand
		return view
	}
	view.Board.Rows = append([]room.WordRow(nil), view.Board.Rows...)
	row := &view.Board.Rows[option.row]
	row.Slots = append([]room.WordSlot(nil), row.Slots...)
	row.Slots[option.slot].Card = nil
	row.IsComplete = false
	return view
}

func (index *Index) completesOpponentRow(view View, letter string) bool {
	for _, board := range view.OpponentBoards {
		for _, row := range board.Rows {
			if row.IsComplete {
				continue
			}
			text := []byte(rowText(row))
			gap := -1
			for i, char := range text {
				if char != 0 {
					continue
				}
				if gap >= 0 {
					gap = -1
					break
				}
				gap = i
			}
			if gap < 0 {
				continue
			}
			text[gap] = cardLetter(letter)
			if _, valid := index.words[string(text)]; valid {
				return true
			}
		}
	}
	return false
}
