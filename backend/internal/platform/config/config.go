// Package config loads the service configuration from environment variables.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"net"
	"strconv"
)

// Config is the complete runtime configuration.
type Config struct {
	// Port is the TCP port to listen on (PORT, default 8080). 0 picks a free port.
	Port int
	// StaticDir is the built frontend to serve (STATIC_DIR). Empty means API only.
	StaticDir string
	// LogLevel is the minimum level logged (LOG_LEVEL, default info).
	LogLevel slog.Level
}

// Addr is the listen address for Port on all interfaces.
func (c Config) Addr() string {
	return net.JoinHostPort("", strconv.Itoa(c.Port))
}

// Load reads the configuration through getenv, normally os.Getenv. Unset
// variables take their defaults; every invalid variable is reported at once.
func Load(getenv func(string) string) (Config, error) {
	cfg := Config{Port: 8080, LogLevel: slog.LevelInfo, StaticDir: getenv("STATIC_DIR")}
	var errs []error

	if v := getenv("PORT"); v != "" {
		port, err := strconv.Atoi(v)
		if err != nil || port < 0 || port > 65535 {
			errs = append(errs, fmt.Errorf("PORT must be an integer from 0 to 65535, got %q", v))
		}
		cfg.Port = port
	}
	if v := getenv("LOG_LEVEL"); v != "" {
		if err := cfg.LogLevel.UnmarshalText([]byte(v)); err != nil {
			errs = append(errs, fmt.Errorf("LOG_LEVEL must be debug, info, warn or error, got %q", v))
		}
	}

	if err := errors.Join(errs...); err != nil {
		return Config{}, fmt.Errorf("config: %w", err)
	}
	return cfg, nil
}
