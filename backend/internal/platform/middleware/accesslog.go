package middleware

import (
	"log/slog"
	"net/http"
	"time"
)

// AccessLog logs one structured line per request after it completes. Server
// errors are logged at error level, everything else at info.
//
// The line is written from a defer, so a request that Recover aborts with
// http.ErrAbortHandler (a panic after the response started) is logged too.
func AccessLog(logger *slog.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			rec := &responseRecorder{ResponseWriter: w}
			defer func() {
				status := rec.statusCode()
				level := slog.LevelInfo
				if status >= http.StatusInternalServerError {
					level = slog.LevelError
				}
				logger.LogAttrs(r.Context(), level, "http request",
					slog.String("method", r.Method),
					slog.String("path", r.URL.Path),
					slog.Int("status", status),
					slog.Float64("duration_ms", float64(time.Since(start))/float64(time.Millisecond)),
					slog.Int("bytes", rec.bytes),
					slog.String("request_id", RequestIDFrom(r.Context())),
				)
			}()
			next.ServeHTTP(rec, r)
		})
	}
}
