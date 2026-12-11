// Package bot plans moves from a computer player's view of a Word Dash match.
package bot

import (
	_ "embed"
	"slices"
	"strings"

	"github.com/sras1599/wordit/backend/internal/room"
)

const easyWordLimit = 3000

//go:embed data/common-words.txt
var commonWords string

type letters [26]uint8

type indexedWord struct {
	text  string
	count letters
	mask  uint32
}

// Index stores normalized dictionary entries by length.
type Index struct {
	byLength       map[int][]indexedWord
	easyByLength   map[int][]indexedWord
	mediumByLength map[int][]indexedWord
	words          map[string]struct{}
}

type WordSource interface {
	EachWord(func(string))
}

func NewIndex(source WordSource) *Index {
	index := &Index{
		byLength:       make(map[int][]indexedWord),
		easyByLength:   make(map[int][]indexedWord),
		mediumByLength: make(map[int][]indexedWord),
		words:          make(map[string]struct{}),
	}
	source.EachWord(func(word string) {
		if strings.Trim(word, "abcdefghijklmnopqrstuvwxyz") != "" {
			return
		}
		index.byLength[len(word)] = append(index.byLength[len(word)], newIndexedWord(word))
		index.words[word] = struct{}{}
	})
	for _, group := range index.byLength {
		slices.SortFunc(group, func(a, b indexedWord) int { return strings.Compare(a.text, b.text) })
	}
	for rank, word := range strings.Fields(commonWords) {
		if _, valid := index.words[word]; !valid {
			continue
		}
		entry := newIndexedWord(word)
		length := len(word)
		index.mediumByLength[length] = append(index.mediumByLength[length], entry)
		if rank < easyWordLimit {
			index.easyByLength[length] = append(index.easyByLength[length], entry)
		}
	}
	return index
}

func newIndexedWord(word string) indexedWord {
	entry := indexedWord{text: word}
	for i := range len(word) {
		letter := word[i] - 'a'
		entry.count[letter]++
		entry.mask |= 1 << letter
	}
	return entry
}

func (index *Index) wordsOfLength(difficulty room.BotDifficulty, length int) []indexedWord {
	if difficulty == room.BotEasy && len(index.easyByLength[length]) > 0 {
		return index.easyByLength[length]
	}
	// Use the next larger list for custom lengths missing from a bot's list.
	if (difficulty == room.BotEasy || difficulty == room.BotMedium) && len(index.mediumByLength[length]) > 0 {
		return index.mediumByLength[length]
	}
	return index.byLength[length]
}

func letterIndex(letter string) (int, bool) {
	if len(letter) != 1 {
		return 0, false
	}
	char := letter[0] | 0x20
	if char < 'a' || char > 'z' {
		return 0, false
	}
	return int(char - 'a'), true
}

func cardLetter(letter string) byte {
	index, ok := letterIndex(letter)
	if !ok {
		return 0
	}
	return byte('a' + index)
}

func (pool *letters) add(letter string) {
	if index, ok := letterIndex(letter); ok {
		pool[index]++
	}
}

func (pool letters) mask() uint32 {
	var mask uint32
	for i, count := range pool {
		if count > 0 {
			mask |= 1 << i
		}
	}
	return mask
}

func (pool letters) fits(word indexedWord) bool {
	for i, count := range word.count {
		if count > pool[i] {
			return false
		}
	}
	return true
}

func (pool letters) after(word indexedWord) letters {
	for i, count := range word.count {
		pool[i] -= count
	}
	return pool
}
