// Package middleware holds the cross-cutting HTTP middleware applied to every
// request. It knows nothing about any feature.
package middleware

import (
	"net/http"
	"slices"
)

// Middleware wraps a handler with extra behavior.
type Middleware func(http.Handler) http.Handler

// Chain wraps h in mws. The first middleware is the outermost: it sees the
// request first and the response last.
func Chain(h http.Handler, mws ...Middleware) http.Handler {
	for _, mw := range slices.Backward(mws) {
		h = mw(h)
	}
	return h
}
