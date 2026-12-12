package room

import "github.com/sras1599/wordit/backend/config"

func (s *GameState) EmptyWindowMs() int64 {
	if s.RoomMode() == ModeBot {
		return config.Cfg.BotRecoveryMS
	}
	return config.Cfg.EmptyRoomMS
}

// PausedAt freezes absolute turn deadlines. EmptyUntil additionally suspends
// individual charges until the first human returns.
type Recovery struct {
	PausedAt   int64
	EmptyUntil int64
	ForfeitWin bool
}

func (p *Player) DisconnectRemaining(now int64) int64 {
	used := p.OfflineUsed
	if p.OfflineSince != 0 {
		used += max(0, now-p.OfflineSince)
	}
	return max(0, config.Cfg.DisconnectBudgetMS-used)
}

func (s *GameState) ConnectedHumans() int {
	n := 0
	for _, p := range s.Players {
		if !p.IsBot && p.IsConnected {
			n++
		}
	}
	return n
}

func (s *GameState) TurnDeadline() int64 {
	if s.Turn.GraceUntil > 0 {
		return min(s.Turn.GraceUntil, s.Turn.EndsAtUnixMs)
	}
	return s.Turn.EndsAtUnixMs
}

func (s *GameState) NextDeadline() int64 {
	if s.Recovery.EmptyUntil != 0 {
		return s.Recovery.EmptyUntil
	}
	var next int64
	if s.Recovery.PausedAt == 0 {
		next = s.TurnDeadline()
	}
	for _, p := range s.Players {
		if p.OfflineSince == 0 {
			continue
		}
		end := p.OfflineSince + config.Cfg.DisconnectBudgetMS - p.OfflineUsed
		if next == 0 || end < next {
			next = end
		}
	}
	return next
}

// RefreshClocks runs in the same transaction as a change in the roster.
func (s *GameState) RefreshClocks(now int64) {
	n := s.ConnectedHumans()
	r := &s.Recovery
	if n == 0 {
		if r.EmptyUntil == 0 {
			r.EmptyUntil = now + s.EmptyWindowMs()
		}
	} else {
		r.EmptyUntil = 0
	}
	for i := range s.Players {
		p := &s.Players[i]
		if p.IsBot {
			continue
		}
		if !p.IsConnected {
			p.Interrupted = true
		}
		if p.IsConnected || n == 0 || s.RoomMode() == ModeBot {
			p.OfflineUsed = config.Cfg.DisconnectBudgetMS - p.DisconnectRemaining(now)
			p.OfflineSince = 0
		} else if p.OfflineSince == 0 {
			p.OfflineSince = now
		}
	}

	paused := n == 0 || (n == 1 && s.RoomMode() == ModeFriends)
	if paused && r.PausedAt == 0 {
		r.PausedAt = now
	}
	if !paused && r.PausedAt != 0 {
		delta := now - r.PausedAt
		s.Turn.EndsAtUnixMs += delta
		if s.Turn.GraceUntil > 0 {
			s.Turn.GraceUntil += delta
		}
		r.PausedAt = 0
	}
	owner, err := s.GetPlayer(s.Turn.CurrentPlayerID)
	if err != nil || owner.IsConnected || owner.IsBot {
		s.Turn.GraceUntil = 0
	} else if s.Turn.GraceUntil == 0 {
		start := now
		if r.PausedAt != 0 {
			start = r.PausedAt
		}
		s.Turn.GraceUntil = start + config.Cfg.TurnGraceMS
	}
}

func (s *GameState) FrozenTurnMs() int64 {
	if s.Recovery.PausedAt == 0 {
		return 0
	}
	return max(0, s.TurnDeadline()-s.Recovery.PausedAt)
}
