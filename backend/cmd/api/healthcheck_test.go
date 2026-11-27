package main

import (
	"context"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// portOf returns the port a test listener is bound to.
func portOf(t *testing.T, addr net.Addr) string {
	t.Helper()
	_, port, err := net.SplitHostPort(addr.String())
	if err != nil {
		t.Fatalf("bad listener address %q: %v", addr, err)
	}
	return port
}

func TestHealthcheck(t *testing.T) {
	tests := []struct {
		name    string
		status  int
		wantErr bool
	}{
		{"200 is healthy", http.StatusOK, false},
		{"503 is unhealthy", http.StatusServiceUnavailable, true},
		{"404 is unhealthy", http.StatusNotFound, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			requests := make(chan string, 1)
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				requests <- r.Method + " " + r.URL.Path
				w.WriteHeader(tt.status)
			}))
			t.Cleanup(srv.Close)
			env := map[string]string{"PORT": portOf(t, srv.Listener.Addr())}

			err := healthcheck(t.Context(), func(k string) string { return env[k] })
			if (err != nil) != tt.wantErr {
				t.Errorf("healthcheck() = %v, wantErr %v", err, tt.wantErr)
			}
			select {
			case got := <-requests:
				if got != "GET /healthz" {
					t.Errorf("probe requested %q, want %q", got, "GET /healthz")
				}
			default:
				t.Error("probe sent no request")
			}
		})
	}
}

func TestHealthcheckFails(t *testing.T) {
	// A port that was free a moment ago: nothing answers on it.
	var lc net.ListenConfig
	ln, err := lc.Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	closedPort := portOf(t, ln.Addr())
	_ = ln.Close()

	tests := map[string]map[string]string{
		"nothing listening": {"PORT": closedPort},
		"invalid port":      {"PORT": "eighty"},
		"port zero":         {"PORT": "0"},
	}
	for name, env := range tests {
		t.Run(name, func(t *testing.T) {
			if err := healthcheck(t.Context(), func(k string) string { return env[k] }); err == nil {
				t.Fatal("healthcheck() = nil, want an error")
			}
		})
	}
}

func TestHealthcheckTimesOut(t *testing.T) {
	release := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { <-release }))
	t.Cleanup(func() { close(release); srv.Close() })
	env := map[string]string{"PORT": portOf(t, srv.Listener.Addr())}

	// The caller's deadline is shorter than healthcheckTimeout and must win.
	ctx, cancel := context.WithTimeout(t.Context(), 50*time.Millisecond)
	defer cancel()
	start := time.Now()
	if err := healthcheck(ctx, func(k string) string { return env[k] }); err == nil {
		t.Fatal("healthcheck() = nil against a server that never answers")
	}
	if elapsed := time.Since(start); elapsed > healthcheckTimeout {
		t.Errorf("healthcheck took %v, want it bounded by the context", elapsed)
	}
}

// TestHealthcheckProbesRun checks the probe against the real server, the way
// the container HEALTHCHECK uses it.
func TestHealthcheckProbesRun(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	logs, logWriter := io.Pipe()
	env := map[string]string{"PORT": "0"}

	done := make(chan error, 1)
	go func() {
		done <- execute(ctx, nil, func(k string) string { return env[k] }, logWriter)
		_ = logWriter.Close()
	}()
	addr := waitForListen(t, logs)
	go func() { _, _ = io.Copy(io.Discard, logs) }()

	_, port, _ := net.SplitHostPort(addr)
	probeEnv := map[string]string{"PORT": port}
	if err := execute(t.Context(), []string{"healthcheck"}, func(k string) string { return probeEnv[k] }, io.Discard); err != nil {
		t.Errorf("execute(healthcheck) = %v, want nil against a running server", err)
	}

	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Errorf("run() = %v, want nil after cancellation", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return after cancellation")
	}
}

func TestExecuteRejectsUnknownArguments(t *testing.T) {
	for _, args := range [][]string{{"serve"}, {"healthcheck", "extra"}, {"-healthcheck"}} {
		err := execute(t.Context(), args, func(string) string { return "" }, io.Discard)
		if err == nil || !strings.Contains(err.Error(), "usage") {
			t.Errorf("execute(%q) = %v, want a usage error", args, err)
		}
	}
}
