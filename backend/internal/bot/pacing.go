package bot

import (
	"math/rand/v2"
	"time"

	"github.com/sras1599/wordit/backend/internal/room"
)

type Delay [2]time.Duration

func (d Delay) Jitter() time.Duration {
	return d[0] + time.Duration(rand.Int64N(int64(d[1]-d[0])+1))
}

type Pacing struct {
	Draw         Delay
	Move         Delay
	BetweenWords Delay
	Discard      Delay
	OutOfTurn    Delay
}

func Delays(difficulty room.BotDifficulty) Pacing {
	delay := func(low, high int) Delay {
		return Delay{time.Duration(low) * time.Millisecond, time.Duration(high) * time.Millisecond}
	}
	switch difficulty {
	case room.BotEasy:
		return Pacing{
			Draw: delay(1100, 2400), Move: delay(2000, 3000), BetweenWords: delay(800, 1800),
			Discard: delay(800, 1600), OutOfTurn: delay(12000, 20000),
		}
	case room.BotHard:
		return Pacing{
			Draw: delay(400, 850), Move: delay(1000, 2000), BetweenWords: delay(300, 800),
			Discard: delay(325, 700), OutOfTurn: delay(5000, 8500),
		}
	default:
		return Pacing{
			Draw: delay(650, 1400), Move: delay(1500, 2500), BetweenWords: delay(500, 1200),
			Discard: delay(500, 1100), OutOfTurn: delay(8000, 14000),
		}
	}
}

func (p Pacing) PlacementDelay(onTurn, rowComplete bool) time.Duration {
	delay := p.Move.Jitter()
	if rowComplete {
		delay += p.BetweenWords.Jitter()
	}
	if onTurn {
		return delay
	}
	return delay * 3
}
