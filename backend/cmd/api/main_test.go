package main

import (
	"bufio"
	"context"
	"encoding/json/v2"
	"io"
	"net"
	"net/http"
	"path/filepath"
	"testing"
	"time"
)

func TestRunServesUntilCancelled(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	logs, logWriter := io.Pipe()
	env := map[string]string{"PORT": "0"}

	done := make(chan error, 1)
	go func() {
		done <- run(ctx, func(k string) string { return env[k] }, logWriter)
		_ = logWriter.Close()
	}()

	addr := waitForListen(t, logs)
	go func() { _, _ = io.Copy(io.Discard, logs) }() // keep draining so logging never blocks

	req, err := http.NewRequestWithContext(t.Context(), http.MethodGet, "http://"+addr+"/healthz", nil)
	if err != nil {
		t.Fatal(err)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("GET /healthz: %v", err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Errorf("GET /healthz = %d, want 200", resp.StatusCode)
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

// waitForListen reads JSON log lines until the "server listening" entry and
// returns its address, so the test never guesses a free port.
func waitForListen(t *testing.T, logs io.Reader) string {
	t.Helper()
	scanner := bufio.NewScanner(logs)
	for scanner.Scan() {
		var entry struct {
			Msg  string `json:"msg"`
			Addr string `json:"addr"`
		}
		if err := json.Unmarshal(scanner.Bytes(), &entry); err != nil {
			t.Fatalf("log line is not JSON: %s", scanner.Bytes())
		}
		if entry.Msg == "server listening" {
			// The listener binds all interfaces; dial loopback on the same port.
			_, port, err := net.SplitHostPort(entry.Addr)
			if err != nil {
				t.Fatalf("bad listen address %q: %v", entry.Addr, err)
			}
			return "127.0.0.1:" + port
		}
	}
	t.Fatalf("run exited before listening: %v", scanner.Err())
	return ""
}

func TestRunFailsFast(t *testing.T) {
	tests := map[string]map[string]string{
		"invalid port":         {"PORT": "eighty"},
		"missing static dir":   {"PORT": "0", "STATIC_DIR": filepath.Join(t.TempDir(), "missing")},
		"static dir w/o index": {"PORT": "0", "STATIC_DIR": t.TempDir()},
	}
	for name, env := range tests {
		t.Run(name, func(t *testing.T) {
			err := run(t.Context(), func(k string) string { return env[k] }, io.Discard)
			if err == nil {
				t.Fatal("run() = nil, want a configuration error")
			}
		})
	}
}
