// Package health is the liveness feature used by the container healthcheck.
package health

import (
	"net/http"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
)

// Register mounts the liveness route on mux.
func Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /healthz", handleHealth)
}

type status struct {
	Status string `json:"status"`
}

// handleHealth reports that the process is serving HTTP. The service has no
// dependencies, so liveness is all there is to check.
func handleHealth(w http.ResponseWriter, _ *http.Request) {
	respond.JSON(w, http.StatusOK, status{Status: "ok"})
}
