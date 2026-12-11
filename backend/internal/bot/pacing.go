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
	Start        Delay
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
		return Pacing{delay(2500, 4500), delay(2200, 4800), delay(1200, 2500), delay(800, 1800), delay(1600, 3200), delay(5000, 9000)}
	case room.BotHard:
		return Pacing{delay(1200, 2400), delay(800, 1700), delay(350, 850), delay(300, 800), delay(650, 1400), delay(1600, 3200)}
	default:
		return Pacing{delay(1800, 3200), delay(1300, 2800), delay(650, 1500), delay(500, 1200), delay(1000, 2200), delay(3000, 6000)}
	}
}
