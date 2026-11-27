// Command api serves the calculator REST API and, when STATIC_DIR is set, the
// built frontend from the same origin.
//
// Usage:
//
//	api              serve until SIGINT or SIGTERM
//	api healthcheck  exit 0 if the server on PORT answers GET /healthz with 200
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
	err := execute(ctx, os.Args[1:], os.Getenv, os.Stdout)
	stop()
	if err != nil {
		fmt.Fprintln(os.Stderr, "api:", err)
		os.Exit(1)
	}
}

// execute runs the command named by args: no arguments serves, "healthcheck"
// probes a server that is already running.
func execute(ctx context.Context, args []string, getenv func(string) string, stdout io.Writer) error {
	switch {
	case len(args) == 0:
		return run(ctx, getenv, stdout)
	case len(args) == 1 && args[0] == "healthcheck":
		return healthcheck(ctx, getenv)
	default:
		return fmt.Errorf("unknown arguments %q (usage: api [healthcheck])", args)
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
