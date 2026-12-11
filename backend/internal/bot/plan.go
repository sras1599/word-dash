package bot

import (
	"cmp"
	"context"
	"slices"
	"strings"
	"time"

	"github.com/sras1599/wordit/backend/internal/room"
)

const planningBudget = 80 * time.Millisecond

// View has the bot's own cards and the visible part of the table.
type View struct {
	Hand           []room.Card
	Board          room.WordBoard
	WordLengths    []int
	DrawPileCount  int
	DiscardTop     *room.Card
	OpponentBoards []room.WordBoard
}

type score struct {
	rows        int
	placed      int
	flexibility int
}

func (a score) compare(b score) int {
	if a.rows != b.rows {
		return cmp.Compare(a.rows, b.rows)
	}
	if a.placed != b.placed {
		return cmp.Compare(a.placed, b.placed)
	}
	return cmp.Compare(a.flexibility, b.flexibility)
}

// Plan specifies the words to complete. Empty entries leave that row available.
type Plan struct {
	words []string
	clear []bool
	score score
}

func (index *Index) Plan(ctx context.Context, difficulty room.BotDifficulty, view View) Plan {
	ctx, cancel := context.WithTimeout(ctx, planningBudget)
	defer cancel()
	plan := index.plan(ctx, difficulty, view)
	plan.clear = make([]bool, len(plan.words))
	for row, word := range plan.words {
		plan.clear[row] = word == "" && view.Board.Rows[row].IsComplete
	}
	return plan
}

func (index *Index) plan(ctx context.Context, difficulty room.BotDifficulty, view View) Plan {
	switch difficulty {
	case room.BotEasy:
		return index.planEasy(ctx, view)
	case room.BotMedium:
		lockedContext, cancel := divideBudget(ctx, 2)
		locked := index.solve(lockedContext, view, true)
		cancel()
		if locked.score.rows == len(view.WordLengths) {
			return locked
		}
		full := index.solve(ctx, view, false)
		if full.score.rows > locked.score.rows {
			return full
		}
		return locked
	default:
		return index.solve(ctx, view, false)
	}
}

func divideBudget(ctx context.Context, parts int) (context.Context, context.CancelFunc) {
	return context.WithTimeout(ctx, remainingBudget(ctx)/time.Duration(parts))
}

func remainingBudget(ctx context.Context) time.Duration {
	deadline, _ := ctx.Deadline()
	return time.Until(deadline)
}

func rowText(row room.WordRow) string {
	text := make([]byte, len(row.Slots))
	for i, slot := range row.Slots {
		if slot.Card != nil {
			text[i] = cardLetter(slot.Card.Letter)
		}
	}
	return string(text)
}

// planEasy chooses one row at a time. A letter already in the right slot
// can stay in place, but every other letter must come from the hand.
func (index *Index) planEasy(ctx context.Context, view View) Plan {
	plan := Plan{words: make([]string, len(view.WordLengths))}
	var hand letters
	for _, card := range view.Hand {
		hand.add(card.Letter)
	}
	for row, length := range view.WordLengths {
		boardRow := view.Board.Rows[row]
		current := rowText(boardRow)
		if boardRow.IsComplete {
			plan.words[row] = current
			plan.score.rows++
			plan.score.placed += length
			continue
		}
		bestMoves := length + 1
		bestRemainder := hand
		presence := hand.mask()
		for i := range len(current) {
			if current[i] >= 'a' && current[i] <= 'z' {
				presence |= 1 << (current[i] - 'a')
			}
		}
		for _, word := range index.byLength[length] {
			if ctx.Err() != nil {
				break
			}
			if word.mask & ^presence != 0 {
				continue
			}
			remaining, moves := hand, 0
			for slot := range len(word.text) {
				letter := word.text[slot]
				if current[slot] == letter {
					continue
				}
				moves++
				if moves >= bestMoves || remaining[letter-'a'] == 0 {
					moves = bestMoves
					break
				}
				remaining[letter-'a']--
			}
			if moves < bestMoves {
				plan.words[row] = word.text
				bestMoves, bestRemainder = moves, remaining
				if bestMoves == 1 {
					break
				}
			}
		}
		if plan.words[row] != "" {
			plan.score.rows++
			plan.score.placed += length
			hand = bestRemainder
		}
	}
	plan.score.flexibility = flexibility(hand)
	return plan
}

// solve starts with the words already valid on the board. The search can
// replace that layout only when it improves the score.
func (index *Index) solve(ctx context.Context, view View, lockComplete bool) Plan {
	var pool letters
	for _, card := range view.Hand {
		pool.add(card.Letter)
	}

	current := make([]string, len(view.WordLengths))
	best := Plan{words: make([]string, len(current))}
	for i, row := range view.Board.Rows {
		if row.IsComplete {
			word := rowText(row)
			best.words[i] = word
			best.score.rows++
			best.score.placed += len(word)
			if lockComplete {
				current[i] = word
			}
		}
		if row.IsComplete && lockComplete {
			continue
		}
		for _, slot := range row.Slots {
			if slot.Card != nil {
				pool.add(slot.Card.Letter)
			}
		}
	}

	leftover := pool
	if !lockComplete {
		for _, word := range best.words {
			for i := range len(word) {
				if word[i] >= 'a' && word[i] <= 'z' && leftover[word[i]-'a'] > 0 {
					leftover[word[i]-'a']--
				}
			}
		}
	}
	best.score.flexibility = flexibility(leftover)
	if best.score.rows == len(current) {
		return best
	}

	mask := pool.mask()
	available := make(map[int][]indexedWord)
	filterContext, cancelFilter := divideBudget(ctx, 2)
	defer cancelFilter()
	for row, length := range view.WordLengths {
		if current[row] != "" {
			continue
		}
		if _, scanned := available[length]; scanned {
			continue
		}
		// Count and mask filtering is done once per length for this owned pool.
		var matches []indexedWord
		for _, word := range index.byLength[length] {
			if filterContext.Err() != nil {
				break
			}
			if word.mask & ^mask == 0 && pool.fits(word) {
				matches = append(matches, word)
			}
		}
		available[length] = matches
	}

	type searchRow struct {
		row   int
		words []indexedWord
	}
	rows := make([]searchRow, 0, len(current))
	fixed := score{}
	for row, length := range view.WordLengths {
		if current[row] != "" {
			fixed.rows++
			fixed.placed += length
		} else {
			rows = append(rows, searchRow{row: row, words: available[length]})
		}
	}
	// Try the rows that have the fewest available words first.
	slices.SortStableFunc(rows, func(a, b searchRow) int { return cmp.Compare(len(a.words), len(b.words)) })

	// Anagrams and repeated row lengths can lead to the same remaining pool.
	type searchState struct {
		depth  int
		pool   letters
		rows   int
		placed int
	}
	visited := make(map[searchState]struct{})

	var search func(int, letters, score)
	search = func(depth int, remaining letters, value score) {
		if ctx.Err() != nil || best.score.rows == len(current) || value.rows+len(rows)-depth < best.score.rows {
			return
		}
		value.flexibility = flexibility(remaining)
		if value.compare(best.score) > 0 {
			best.score = value
			copy(best.words, current)
		}
		if depth == len(rows) {
			return
		}
		key := searchState{depth: depth, pool: remaining, rows: value.rows, placed: value.placed}
		if _, seen := visited[key]; seen {
			return
		}
		if len(visited) < 4096 {
			visited[key] = struct{}{}
		}

		row := rows[depth]
		mask := remaining.mask()
		for _, word := range row.words {
			if ctx.Err() != nil || best.score.rows == len(current) {
				break
			}
			if word.mask & ^mask != 0 || !remaining.fits(word) {
				continue
			}
			current[row.row] = word.text
			search(depth+1, remaining.after(word), score{rows: value.rows + 1, placed: value.placed + len(word.text)})
			current[row.row] = ""
		}
		search(depth+1, remaining, value)
	}
	search(0, pool, fixed)
	return best
}

func flexibility(pool letters) int {
	value, vowels, consonants := 0, 0, 0
	for letter, count := range pool {
		if count == 0 {
			continue
		}
		char := byte('a' + letter)
		value += 4 - 2*(int(count)-1)
		if strings.ContainsRune("aeiou", rune(char)) {
			vowels += int(count)
		} else {
			consonants += int(count)
			if strings.ContainsRune("qzxjvkwy", rune(char)) {
				value -= int(count) * 2
			}
		}
	}
	// A usable reserve usually has about two consonants per vowel.
	spread := consonants - 2*vowels
	return value - max(spread, -spread)
}
