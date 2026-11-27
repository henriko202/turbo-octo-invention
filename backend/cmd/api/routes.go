package main

import (
	"log/slog"
	"net/http"

	"github.com/henriko202/turbo-octo-invention/backend/internal/calculator"
	"github.com/henriko202/turbo-octo-invention/backend/internal/health"
	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/middleware"
	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
	"github.com/henriko202/turbo-octo-invention/backend/internal/spa"
)

// newHandler is the only place that knows every feature. app may be nil,
// which makes the service API-only.
//
// API routes live on their own mux behind the /api/ prefix, so an unknown
// /api/ path gets a 404 problem from that mux and can never reach the SPA's
// catch-all route on the site mux.
func newHandler(logger *slog.Logger, app *spa.App) http.Handler {
	api := http.NewServeMux()
	calculator.Register(api)
	health.RegisterAPI(api)

	site := http.NewServeMux()
	health.Register(site)
	if app != nil {
		app.Register(site)
	}

	root := http.NewServeMux()
	apiHandler := respond.WithProblemFallback(api)
	root.Handle("/api/", apiHandler)
	root.Handle("/api", apiHandler)
	root.Handle("/", respond.WithProblemFallback(site))

	return middleware.Chain(root,
		middleware.RequestID,
		middleware.AccessLog(logger),
		middleware.Recover(logger),
		middleware.SecurityHeaders,
	)
}
