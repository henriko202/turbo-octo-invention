// Command api serves the calculator REST API and, when STATIC_DIR is set, the
// built frontend from the same origin.
package main

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"net"
	"os"
	"os/signal"
	"syscall"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/config"
	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/server"
	"github.com/henriko202/turbo-octo-invention/backend/internal/spa"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	err := run(ctx, os.Getenv, os.Stdout)
	stop()
	if err != nil {
		fmt.Fprintln(os.Stderr, "api:", err)
		os.Exit(1)
	}
}

// run loads the configuration, wires the features and serves until ctx is
// done. Logs go to stdout as JSON.
func run(ctx context.Context, getenv func(string) string, stdout io.Writer) error {
	cfg, err := config.Load(getenv)
	if err != nil {
		return err
	}
	logger := slog.New(slog.NewJSONHandler(stdout, &slog.HandlerOptions{Level: cfg.LogLevel}))

	var app *spa.App
	if cfg.StaticDir != "" {
		app, err = spa.Open(cfg.StaticDir)
		if err != nil {
			return err
		}
		defer app.Close()
	}

	var lc net.ListenConfig
	ln, err := lc.Listen(ctx, "tcp", cfg.Addr())
	if err != nil {
		return fmt.Errorf("listen: %w", err)
	}
	logger.Info("server listening", slog.String("addr", ln.Addr().String()), slog.String("static_dir", cfg.StaticDir))

	return server.Serve(ctx, ln, newHandler(logger, app), logger)
}
