package config

import (
	"os"
	"strconv"
	"strings"
)

const (
	defaultPort              = "8080"
	defaultTurnDurationMS    = 90_000
	defaultMinTurnDurationMS = 30_000
	defaultCORSOrigin        = "http://localhost:5173"
)

var defaultWordLengths = []int{3, 4, 5}

// Cfg is the package-level config, loaded once at startup from environment
// variables. Any package that imports config can reference Cfg directly.
var Cfg = Load()

type Config struct {
	DisconnectBudgetMS int64
	TurnGraceMS        int64
	EmptyRoomMS        int64
	BotRecoveryMS      int64
	MinTurnDurationMS  int
	Port               string
	DBURL              string
	RedisURL           string
	TurnDurationMS     int
	DefaultWordLengths []int
	CORSOrigin         string
}

func (c Config) Addr() string {
	return ":" + c.Port
}

// Accept positive millisecond durations up to one day. Preserve defaults
// for absent, invalid or out-of-range values.
func durationMS(key string, fallback int64) int64 {
	ms, err := strconv.ParseInt(os.Getenv(key), 10, 64)
	if err != nil || ms <= 0 || ms > 86_400_000 {
		return fallback
	}
	return ms
}

func Load() Config {
	turnDurationMS := defaultTurnDurationMS
	if raw := os.Getenv("TURN_DURATION_MS"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed > 0 {
			turnDurationMS = parsed
		}
	}

	wordLengths := defaultWordLengths
	if raw := os.Getenv("DEFAULT_WORD_LENGTHS"); raw != "" {
		if parsed := parseIntList(raw); len(parsed) > 0 {
			wordLengths = parsed
		}
	}

	return Config{
		DisconnectBudgetMS: durationMS("DISCONNECT_BUDGET_MS", 120000),
		TurnGraceMS:        durationMS("TURN_GRACE_MS", 15000),
		EmptyRoomMS:        durationMS("EMPTY_ROOM_MS", 120000),
		BotRecoveryMS:      durationMS("BOT_RECOVERY_MS", 120000),
		MinTurnDurationMS:  int(min(defaultMinTurnDurationMS, durationMS("MIN_TURN_DURATION_MS", defaultMinTurnDurationMS))),
		Port:               getEnvOrDefault("PORT", defaultPort),
		DBURL:              os.Getenv("DB_URL"),
		RedisURL:           os.Getenv("REDIS_URL"),
		TurnDurationMS:     turnDurationMS,
		DefaultWordLengths: wordLengths,
		CORSOrigin:         getEnvOrDefault("CORS_ORIGIN", defaultCORSOrigin),
	}
}

func getEnvOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func parseIntList(s string) []int {
	parts := strings.Split(s, ",")
	result := make([]int, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if n, err := strconv.Atoi(p); err == nil && n > 0 {
			result = append(result, n)
		}
	}
	return result
}
