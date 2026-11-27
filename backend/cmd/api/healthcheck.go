package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"strconv"
	"time"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/config"
)

// healthcheckTimeout bounds one probe. It stays below the container
// HEALTHCHECK timeout so a hung server is reported by the probe itself.
const healthcheckTimeout = 3 * time.Second

// healthcheck probes GET /healthz on the loopback interface at the configured
// PORT and returns nil only for a 200 response. It exists because the runtime
// image has no shell or curl: the container HEALTHCHECK runs the binary
// itself as "api healthcheck".
func healthcheck(ctx context.Context, getenv func(string) string) error {
	cfg, err := config.Load(getenv)
	if err != nil {
		return err
	}
	if cfg.Port == 0 {
		return errors.New("healthcheck: PORT 0 picks a random port, so there is nothing to probe")
	}

	ctx, cancel := context.WithTimeout(ctx, healthcheckTimeout)
	defer cancel()

	url := "http://" + net.JoinHostPort("127.0.0.1", strconv.Itoa(cfg.Port)) + "/healthz"
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return fmt.Errorf("healthcheck: %w", err)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return fmt.Errorf("healthcheck: %w", err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("healthcheck: GET %s returned %d", url, resp.StatusCode)
	}
	return nil
}
