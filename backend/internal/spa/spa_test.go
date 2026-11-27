package spa

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const indexHTML = "<!doctype html><title>app</title>"

// newSite builds a static directory inside a parent that also holds a file
// the app must never serve.
func newSite(t *testing.T) (dir string) {
	t.Helper()
	parent := t.TempDir()
	dir = filepath.Join(parent, "dist")
	write(t, filepath.Join(parent, "secret.txt"), "secret")
	write(t, filepath.Join(dir, "index.html"), indexHTML)
	write(t, filepath.Join(dir, "favicon.svg"), "<svg/>")
	write(t, filepath.Join(dir, "assets", "index-abc123.js"), "console.log(1)")
	return dir
}

func write(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
}

func openApp(t *testing.T, dir string) *App {
	t.Helper()
	app, err := Open(dir)
	if err != nil {
		t.Fatalf("Open(%q) error = %v", dir, err)
	}
	t.Cleanup(func() { _ = app.Close() })
	return app
}

func newMux(app *App) *http.ServeMux {
	mux := http.NewServeMux()
	app.Register(mux)
	return mux
}

func TestServe(t *testing.T) {
	mux := newMux(openApp(t, newSite(t)))

	tests := []struct {
		name, path  string
		status      int
		body, cache string
		contentType string // substring: the system MIME table varies by OS
	}{
		{"root serves index", "/", 200, indexHTML, "no-cache", "text/html"},
		{"client route falls back to index", "/history/42", 200, indexHTML, "no-cache", "text/html"},
		{"directory falls back to index", "/assets", 200, indexHTML, "no-cache", "text/html"},
		{"hashed asset is immutable", "/assets/index-abc123.js", 200, "console.log(1)", "public, max-age=31536000, immutable", "javascript"},
		{"other file revalidates", "/favicon.svg", 200, "<svg/>", "no-cache", "image/svg+xml"},
		{"missing file is a 404, not index", "/assets/missing.js", 404, "", "", "application/problem+json"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, tt.path, nil))

			if rec.Code != tt.status {
				t.Fatalf("status = %d, want %d; body: %s", rec.Code, tt.status, rec.Body)
			}
			if tt.body != "" && rec.Body.String() != tt.body {
				t.Errorf("body = %q, want %q", rec.Body, tt.body)
			}
			if got := rec.Header().Get("Cache-Control"); got != tt.cache {
				t.Errorf("Cache-Control = %q, want %q", got, tt.cache)
			}
			if got := rec.Header().Get("Content-Type"); !strings.Contains(got, tt.contentType) {
				t.Errorf("Content-Type = %q, want it to contain %q", got, tt.contentType)
			}
		})
	}
}

// TestServeRejectsTraversal calls the handler directly: ServeMux would clean
// most of these paths first, and the handler must be safe without it.
func TestServeRejectsTraversal(t *testing.T) {
	app := openApp(t, newSite(t))

	for _, target := range []string{
		"/../secret.txt",
		"/%2e%2e/secret.txt",
		"/assets/..%2f..%2fsecret.txt",
		"/..%5csecret.txt",
		"/assets/..%5c..%5csecret.txt",
	} {
		rec := httptest.NewRecorder()
		app.serve(rec, httptest.NewRequest(http.MethodGet, target, nil))
		if rec.Code != http.StatusNotFound || strings.Contains(rec.Body.String(), "secret") {
			t.Errorf("GET %s = %d %q, want 404 without the secret", target, rec.Code, rec.Body)
		}
	}
}

func TestServeOnlyAnswersGetAndHead(t *testing.T) {
	mux := newMux(openApp(t, newSite(t)))

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodHead, "/history", nil))
	if rec.Code != http.StatusOK || rec.Body.Len() != 0 {
		t.Errorf("HEAD = %d with %d body bytes, want 200 without a body", rec.Code, rec.Body.Len())
	}

	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/history", nil))
	if rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("POST = %d, want 405", rec.Code)
	}
}

func TestOpenFailsFast(t *testing.T) {
	noIndex := t.TempDir()
	indexIsDir := t.TempDir()
	if err := os.Mkdir(filepath.Join(indexIsDir, "index.html"), 0o750); err != nil {
		t.Fatal(err)
	}

	for name, dir := range map[string]string{
		"missing directory":   filepath.Join(t.TempDir(), "nope"),
		"no index.html":       noIndex,
		"index.html is a dir": indexIsDir,
	} {
		if app, err := Open(dir); err == nil {
			_ = app.Close()
			t.Errorf("%s: Open(%q) succeeded, want an error", name, dir)
		}
	}
}
