// Package bot plans moves from a computer player's view of a Word Dash match.
package bot

import (
	"slices"
	"strings"
)

type letters [26]uint8

type indexedWord struct {
	text  string
	count letters
	mask  uint32
}

// Index stores normalized dictionary entries by length.
type Index struct {
	byLength map[int][]indexedWord
	words    map[string]struct{}
}

type WordSource interface {
	EachWord(func(string))
}

func NewIndex(source WordSource) *Index {
	index := &Index{
		byLength: make(map[int][]indexedWord),
		words:    make(map[string]struct{}),
	}
	source.EachWord(func(word string) {
		entry := indexedWord{text: word}
		for i := range len(word) {
			if word[i] < 'a' || word[i] > 'z' {
				return
			}
			letter := word[i] - 'a'
			entry.count[letter]++
			entry.mask |= 1 << letter
		}
		index.byLength[len(word)] = append(index.byLength[len(word)], entry)
		index.words[word] = struct{}{}
	})
	for _, group := range index.byLength {
		slices.SortFunc(group, func(a, b indexedWord) int { return strings.Compare(a.text, b.text) })
	}
	return index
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
