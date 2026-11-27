package middleware

import (
	"errors"
	"log/slog"
	"net/http"
	"runtime/debug"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
)

// Recover turns a panic in a handler into a logged 500 problem, so one bad
// request cannot take the process down or leak a stack trace to the client.
func Recover(logger *slog.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			rec := &responseRecorder{ResponseWriter: w}
			defer func() {
				v := recover()
				if v == nil {
					return
				}
				if err, ok := v.(error); ok && errors.Is(err, http.ErrAbortHandler) {
					panic(v) // the documented way to abort a response; net/http handles it
				}
				logger.LogAttrs(r.Context(), slog.LevelError, "panic recovered",
					slog.Any("panic", v),
					slog.String("stack", string(debug.Stack())),
					slog.String("request_id", RequestIDFrom(r.Context())),
				)
				if rec.status != 0 {
					// The response has started and cannot be replaced; abort it
					// so the client does not take a truncated body as complete.
					panic(http.ErrAbortHandler)
				}
				respond.InternalError(w)
			}()
			next.ServeHTTP(rec, r)
		})
	}
}
