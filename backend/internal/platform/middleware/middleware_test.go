package middleware

import (
	"bytes"
	"encoding/json/v2"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func newLogger() (*slog.Logger, *bytes.Buffer) {
	var buf bytes.Buffer
	return slog.New(slog.NewJSONHandler(&buf, nil)), &buf
}

func logLines(t *testing.T, buf *bytes.Buffer) []map[string]any {
	t.Helper()
	var lines []map[string]any
	for line := range strings.Lines(buf.String()) {
		var m map[string]any
		if err := json.Unmarshal([]byte(line), &m); err != nil {
			t.Fatalf("log line is not JSON: %q: %v", line, err)
		}
		lines = append(lines, m)
	}
	return lines
}

func TestChainOrder(t *testing.T) {
	var order []string
	mw := func(name string) Middleware {
		return func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				order = append(order, name)
				next.ServeHTTP(w, r)
			})
		}
	}
	h := Chain(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { order = append(order, "handler") }),
		mw("outer"), mw("inner"))
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))

	if got, want := strings.Join(order, ","), "outer,inner,handler"; got != want {
		t.Errorf("order = %s, want %s", got, want)
	}
}

func TestRequestID(t *testing.T) {
	tests := []struct {
		name, inbound string
		keep          bool
	}{
		{"keeps a well-formed inbound ID", "abc-123_DEF.4:5", true},
		{"keeps a 128-character ID", strings.Repeat("a", 128), true},
		{"generates when missing", "", false},
		{"replaces an ID with spaces", "abc 123", false},
		{"replaces an ID with control characters", "abc\x00", false},
		{"replaces non-ASCII", "ação", false},
		{"replaces an oversized ID", strings.Repeat("a", 129), false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var seen string
			h := RequestID(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
				seen = RequestIDFrom(r.Context())
			}))
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			if tt.inbound != "" {
				req.Header.Set(RequestIDHeader, tt.inbound)
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)

			if got := rec.Header().Get(RequestIDHeader); got != seen || seen == "" {
				t.Fatalf("header %q and context %q must match and be non-empty", got, seen)
			}
			if tt.keep && seen != tt.inbound {
				t.Errorf("ID = %q, want inbound %q", seen, tt.inbound)
			}
			if !tt.keep && (seen == tt.inbound || !validRequestID(seen)) {
				t.Errorf("ID = %q, want a fresh valid ID", seen)
			}
		})
	}
}

func TestRequestIDsAreUnique(t *testing.T) {
	h := RequestID(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	seen := map[string]bool{}
	for range 100 {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))
		seen[rec.Header().Get(RequestIDHeader)] = true
	}
	if len(seen) != 100 {
		t.Errorf("got %d unique IDs from 100 requests", len(seen))
	}
}

func TestAccessLog(t *testing.T) {
	tests := []struct {
		name    string
		handler http.HandlerFunc
		status  float64
		bytes   float64
		level   string
	}{
		{"explicit status", func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusTeapot)
			_, _ = w.Write([]byte("short and stout"))
		}, 418, 15, "INFO"},
		{"implicit 200", func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("ok")) }, 200, 2, "INFO"},
		{"no write at all", func(http.ResponseWriter, *http.Request) {}, 200, 0, "INFO"},
		{"server error", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusBadGateway) }, 502, 0, "ERROR"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			logger, buf := newLogger()
			h := RequestID(AccessLog(logger)(tt.handler))
			req := httptest.NewRequest(http.MethodPost, "/api/v1/calculations?x=1", nil)
			req.Header.Set(RequestIDHeader, "req-1")
			h.ServeHTTP(httptest.NewRecorder(), req)

			lines := logLines(t, buf)
			if len(lines) != 1 {
				t.Fatalf("got %d log lines, want 1", len(lines))
			}
			line := lines[0]
			want := map[string]any{
				"msg": "http request", "level": tt.level, "method": "POST", "path": "/api/v1/calculations",
				"status": tt.status, "bytes": tt.bytes, "request_id": "req-1",
			}
			for k, v := range want {
				if line[k] != v {
					t.Errorf("log[%q] = %v, want %v", k, line[k], v)
				}
			}
			if _, ok := line["duration_ms"].(float64); !ok {
				t.Errorf("log has no numeric duration_ms: %v", line)
			}
		})
	}
}

func TestAccessLogLogsAbortedRequest(t *testing.T) {
	logger, buf := newLogger()
	h := AccessLog(logger)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte("partial"))
		panic(http.ErrAbortHandler)
	}))
	defer func() {
		if v := recover(); !isAbort(v) {
			t.Errorf("recovered %v, want http.ErrAbortHandler to keep propagating", v)
		}
		lines := logLines(t, buf)
		if len(lines) != 1 || lines[0]["msg"] != "http request" || lines[0]["status"] != float64(200) || lines[0]["bytes"] != float64(7) {
			t.Errorf("log = %v, want one request line with status 200 and 7 bytes", lines)
		}
	}()
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
}

func TestRecover(t *testing.T) {
	logger, buf := newLogger()
	h := RequestID(Recover(logger)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	})))
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set(RequestIDHeader, "req-2")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusInternalServerError {
		t.Errorf("status = %d, want 500", rec.Code)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/problem+json" {
		t.Errorf("Content-Type = %q", got)
	}
	if body := rec.Body.String(); !strings.Contains(body, `"code":"internal_error"`) || strings.Contains(body, "boom") {
		t.Errorf("body = %s, want an internal_error problem that hides the panic value", body)
	}
	lines := logLines(t, buf)
	if len(lines) != 1 || lines[0]["panic"] != "boom" || lines[0]["request_id"] != "req-2" || lines[0]["stack"] == "" {
		t.Errorf("log = %v, want one entry with the panic, request ID and stack", lines)
	}
}

func TestRecoverAfterResponseStartedAborts(t *testing.T) {
	logger, _ := newLogger()
	h := Recover(logger)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte("partial"))
		panic("boom")
	}))
	defer func() {
		if v := recover(); !isAbort(v) {
			t.Errorf("recovered %v, want http.ErrAbortHandler", v)
		}
	}()
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
}

func TestRecoverRepanicsErrAbortHandler(t *testing.T) {
	logger, buf := newLogger()
	h := Recover(logger)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic(http.ErrAbortHandler)
	}))
	defer func() {
		if v := recover(); !isAbort(v) {
			t.Errorf("recovered %v, want http.ErrAbortHandler", v)
		}
		if buf.Len() != 0 {
			t.Errorf("an intentional abort was logged: %s", buf)
		}
	}()
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
}

func isAbort(recovered any) bool {
	err, ok := recovered.(error)
	return ok && errors.Is(err, http.ErrAbortHandler)
}

func TestSecurityHeaders(t *testing.T) {
	rec := httptest.NewRecorder()
	SecurityHeaders(http.NotFoundHandler()).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	for header, want := range map[string]string{
		"X-Content-Type-Options": "nosniff",
		"X-Frame-Options":        "DENY",
		"Referrer-Policy":        "strict-origin-when-cross-origin",
	} {
		if got := rec.Header().Get(header); got != want {
			t.Errorf("%s = %q, want %q", header, got, want)
		}
	}
}

func TestResponseRecorderUnwrap(t *testing.T) {
	inner := httptest.NewRecorder()
	rec := &responseRecorder{ResponseWriter: inner}
	if err := http.NewResponseController(rec).Flush(); err != nil {
		t.Errorf("Flush through recorder: %v", err)
	}
	if !inner.Flushed {
		t.Error("Flush did not reach the underlying writer")
	}
}
