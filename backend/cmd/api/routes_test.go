package main

import (
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/henriko202/turbo-octo-invention/backend/internal/spa"
)

const indexHTML = "<!doctype html><title>app</title>"

func newSPA(t *testing.T) *spa.App {
	t.Helper()
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte(indexHTML), 0o600); err != nil {
		t.Fatal(err)
	}
	app, err := spa.Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = app.Close() })
	return app
}

type routeCase struct {
	name, method, path string
	status             int
	contentType        string
	bodyContains       string
	allow              string
}

func TestRoutes(t *testing.T) {
	shared := []routeCase{
		{"calculation", "POST", "/api/v1/calculations", 200, "application/json", `"result":3`, ""},
		{"wrong method on API route", "GET", "/api/v1/calculations", 405, "application/problem+json", `"code":"method_not_allowed"`, "POST"},
		{"unknown API path", "GET", "/api/v1/nope", 404, "application/problem+json", `"code":"not_found"`, ""},
		{"API root", "GET", "/api/", 404, "application/problem+json", `"code":"not_found"`, ""},
		{"API prefix without slash", "GET", "/api", 404, "application/problem+json", `"code":"not_found"`, ""},
		{"health", "GET", "/healthz", 200, "application/json", `{"status":"ok"}`, ""},
		{"wrong method on health", "POST", "/healthz", 405, "application/problem+json", `"code":"method_not_allowed"`, "GET, HEAD"},
		{"API health", "GET", "/api/v1/health", 200, "application/json", `{"status":"ok"}`, ""},
		{"wrong method on API health", "POST", "/api/v1/health", 405, "application/problem+json", `"code":"method_not_allowed"`, "GET, HEAD"},
	}

	t.Run("API only", func(t *testing.T) {
		h := newHandler(slog.New(slog.DiscardHandler), nil)
		checkRoutes(t, h, append(shared,
			routeCase{"no SPA means non-API paths are 404", "GET", "/", 404, "application/problem+json", `"code":"not_found"`, ""},
		))
	})

	t.Run("with SPA", func(t *testing.T) {
		h := newHandler(slog.New(slog.DiscardHandler), newSPA(t))
		checkRoutes(t, h, append(shared,
			routeCase{"SPA root", "GET", "/", 200, "text/html", indexHTML, ""},
			routeCase{"SPA client route", "GET", "/history/42", 200, "text/html", indexHTML, ""},
			routeCase{"path that merely starts with api", "GET", "/apis", 200, "text/html", indexHTML, ""},
			routeCase{"SPA rejects writes", "POST", "/history", 405, "application/problem+json", `"code":"method_not_allowed"`, "GET, HEAD"},
		))
	})
}

func checkRoutes(t *testing.T, h http.Handler, cases []routeCase) {
	t.Helper()
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(tt.method, tt.path, strings.NewReader(`{"operation":"add","operands":[1,2]}`))
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)

			if rec.Code != tt.status {
				t.Fatalf("status = %d, want %d; body: %s", rec.Code, tt.status, rec.Body)
			}
			if got := rec.Header().Get("Content-Type"); !strings.HasPrefix(got, tt.contentType) {
				t.Errorf("Content-Type = %q, want %q", got, tt.contentType)
			}
			if !strings.Contains(rec.Body.String(), tt.bodyContains) {
				t.Errorf("body = %s, want it to contain %s", rec.Body, tt.bodyContains)
			}
			if got := rec.Header().Get("Allow"); got != tt.allow {
				t.Errorf("Allow = %q, want %q", got, tt.allow)
			}
			// Every response passes through the middleware stack.
			if rec.Header().Get("X-Request-ID") == "" || rec.Header().Get("X-Content-Type-Options") != "nosniff" {
				t.Errorf("missing middleware headers: %v", rec.Header())
			}
		})
	}
}
