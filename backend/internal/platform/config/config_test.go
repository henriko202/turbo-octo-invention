package config

import (
	"log/slog"
	"strings"
	"testing"
)

func env(vars map[string]string) func(string) string {
	return func(key string) string { return vars[key] }
}

func TestLoad(t *testing.T) {
	tests := []struct {
		name string
		vars map[string]string
		want Config
	}{
		{"defaults", nil, Config{Port: 8080, LogLevel: slog.LevelInfo}},
		{"all set", map[string]string{"PORT": "9090", "STATIC_DIR": "/srv/www", "LOG_LEVEL": "debug"},
			Config{Port: 9090, StaticDir: "/srv/www", LogLevel: slog.LevelDebug}},
		{"port zero picks a free port", map[string]string{"PORT": "0"}, Config{Port: 0, LogLevel: slog.LevelInfo}},
		{"log level is case-insensitive", map[string]string{"LOG_LEVEL": "WARN"}, Config{Port: 8080, LogLevel: slog.LevelWarn}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Load(env(tt.vars))
			if err != nil {
				t.Fatalf("Load() error = %v", err)
			}
			if got != tt.want {
				t.Errorf("Load() = %+v, want %+v", got, tt.want)
			}
		})
	}
}

func TestLoadRejectsInvalidValues(t *testing.T) {
	tests := []struct {
		name string
		vars map[string]string
		want []string // substrings the error must contain
	}{
		{"port not a number", map[string]string{"PORT": "http"}, []string{`PORT`, `"http"`}},
		{"port negative", map[string]string{"PORT": "-1"}, []string{"PORT"}},
		{"port too large", map[string]string{"PORT": "65536"}, []string{"PORT"}},
		{"unknown log level", map[string]string{"LOG_LEVEL": "verbose"}, []string{"LOG_LEVEL", `"verbose"`}},
		{"every problem is reported", map[string]string{"PORT": "x", "LOG_LEVEL": "y"}, []string{"PORT", "LOG_LEVEL"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Load(env(tt.vars))
			if err == nil {
				t.Fatalf("Load() = %+v, want an error", got)
			}
			for _, sub := range tt.want {
				if !strings.Contains(err.Error(), sub) {
					t.Errorf("error %q does not mention %s", err, sub)
				}
			}
		})
	}
}

func TestAddr(t *testing.T) {
	if got := (Config{Port: 8080}).Addr(); got != ":8080" {
		t.Errorf("Addr() = %q, want :8080", got)
	}
}
