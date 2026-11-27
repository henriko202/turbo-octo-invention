// Package health is the liveness feature: GET /healthz for the container
// healthcheck and GET /api/v1/health for the SPA's status indicator.
package health

import (
	"net/http"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
)

// Register mounts the liveness route on mux.
func Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /healthz", handleHealth)
}

// RegisterAPI mounts the same liveness answer on the API mux, the only prefix
// the dev proxy and a typical reverse proxy forward to the service.
func RegisterAPI(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/health", handleAPIHealth)
}

type status struct {
	Status string `json:"status"`
}

// handleHealth reports that the process is serving HTTP. The service has no
// dependencies, so liveness is all there is to check.
func handleHealth(w http.ResponseWriter, _ *http.Request) {
	respond.JSON(w, http.StatusOK, status{Status: "ok"})
}

// handleAPIHealth is handleHealth for the browser, which polls it: a cached
// answer would report a server that is already gone as healthy.
func handleAPIHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	handleHealth(w, r)
}
