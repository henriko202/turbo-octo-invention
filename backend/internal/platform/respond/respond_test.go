package respond

import (
	"math"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestJSON(t *testing.T) {
	rec := httptest.NewRecorder()
	JSON(rec, http.StatusCreated, map[string]int{"n": 1})

	if rec.Code != http.StatusCreated {
		t.Errorf("status = %d, want 201", rec.Code)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("Content-Type = %q", got)
	}
	if got, want := rec.Body.String(), `{"n":1}`; got != want {
		t.Errorf("body = %s, want %s", got, want)
	}
	if got := rec.Header().Get("Content-Length"); got != "7" {
		t.Errorf("Content-Length = %q, want 7", got)
	}
}

func TestJSONUnencodableValuePanicsBeforeWriting(t *testing.T) {
	rec := httptest.NewRecorder()
	defer func() {
		if recover() == nil {
			t.Fatal("JSON(NaN) did not panic")
		}
		if rec.Code != http.StatusOK || rec.Body.Len() != 0 || len(rec.Header()) != 0 {
			t.Errorf("response was touched before the panic: %d %v %q", rec.Code, rec.Header(), rec.Body)
		}
	}()
	JSON(rec, http.StatusOK, math.NaN())
}

func TestProblem(t *testing.T) {
	rec := httptest.NewRecorder()
	Problem(rec, NewProblem(http.StatusUnprocessableEntity, "division_by_zero", "Division by zero is undefined."))

	if rec.Code != http.StatusUnprocessableEntity {
		t.Errorf("status = %d, want 422", rec.Code)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/problem+json" {
		t.Errorf("Content-Type = %q", got)
	}
	want := `{"type":"about:blank","title":"Unprocessable Content","status":422,"code":"division_by_zero","detail":"Division by zero is undefined."}`
	if got := rec.Body.String(); got != want {
		t.Errorf("body = %s\nwant   %s", got, want)
	}
}

func TestTitle(t *testing.T) {
	tests := map[int]string{
		http.StatusBadRequest:            "Bad Request",
		http.StatusNotFound:              "Not Found",
		http.StatusRequestEntityTooLarge: "Content Too Large",
		http.StatusUnsupportedMediaType:  "Unsupported Media Type",
		http.StatusUnprocessableEntity:   "Unprocessable Content",
		http.StatusInternalServerError:   "Internal Server Error",
	}
	for status, want := range tests {
		if got := Title(status); got != want {
			t.Errorf("Title(%d) = %q, want %q", status, got, want)
		}
	}
}

func TestInternalError(t *testing.T) {
	rec := httptest.NewRecorder()
	InternalError(rec)
	want := `{"type":"about:blank","title":"Internal Server Error","status":500,"code":"internal_error","detail":"The server encountered an unexpected error."}`
	if rec.Code != http.StatusInternalServerError || rec.Body.String() != want {
		t.Errorf("got %d %s, want 500 %s", rec.Code, rec.Body, want)
	}
}

func TestWithProblemFallback(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /things", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusAccepted) })
	mux.HandleFunc("DELETE /things", func(_ http.ResponseWriter, _ *http.Request) {})
	mux.HandleFunc("/dir/", func(_ http.ResponseWriter, _ *http.Request) {})
	h := WithProblemFallback(mux)

	tests := []struct {
		name, method, path string
		status             int
		code, allow        string
	}{
		{"matched route is served", http.MethodPost, "/things", http.StatusAccepted, "", ""},
		{"unknown path", http.MethodGet, "/nope", http.StatusNotFound, CodeNotFound, ""},
		{"wrong method", http.MethodGet, "/things", http.StatusMethodNotAllowed, CodeMethodNotAllowed, "DELETE, POST"},
		{"redirect is passed through", http.MethodGet, "/dir", http.StatusTemporaryRedirect, "", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, httptest.NewRequest(tt.method, tt.path, nil))

			if rec.Code != tt.status {
				t.Fatalf("status = %d, want %d", rec.Code, tt.status)
			}
			if got := rec.Header().Get("Allow"); got != tt.allow {
				t.Errorf("Allow = %q, want %q", got, tt.allow)
			}
			if tt.code == "" {
				return
			}
			if got := rec.Header().Get("Content-Type"); got != "application/problem+json" {
				t.Errorf("Content-Type = %q, want application/problem+json", got)
			}
			if want := `"code":"` + tt.code + `"`; !strings.Contains(rec.Body.String(), want) {
				t.Errorf("body = %s, want it to contain %s", rec.Body, want)
			}
		})
	}
}
