package health

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealth(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux)
	RegisterAPI(mux)

	for _, tt := range []struct {
		path, cacheControl string
	}{
		{"/healthz", ""},
		{"/api/v1/health", "no-store"},
	} {
		for _, method := range []string{http.MethodGet, http.MethodHead} {
			rec := httptest.NewRecorder()
			mux.ServeHTTP(rec, httptest.NewRequest(method, tt.path, nil))

			if rec.Code != http.StatusOK {
				t.Errorf("%s %s status = %d, want 200", method, tt.path, rec.Code)
			}
			if got := rec.Header().Get("Content-Type"); got != "application/json" {
				t.Errorf("%s %s Content-Type = %q", method, tt.path, got)
			}
			if got := rec.Header().Get("Cache-Control"); got != tt.cacheControl {
				t.Errorf("%s %s Cache-Control = %q, want %q", method, tt.path, got, tt.cacheControl)
			}
		}

		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, tt.path, nil))
		if got, want := rec.Body.String(), `{"status":"ok"}`; got != want {
			t.Errorf("%s body = %s, want %s", tt.path, got, want)
		}
	}
}
