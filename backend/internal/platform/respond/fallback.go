package respond

import "net/http"

// WithProblemFallback serves mux, but answers requests that match no route
// with a 404 or 405 problem instead of ServeMux's text/plain pages.
func WithProblemFallback(mux *http.ServeMux) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h, pattern := mux.Handler(r)
		if pattern != "" {
			mux.ServeHTTP(w, r)
			return
		}

		// For an unmatched request ServeMux returns a handler that replies 404,
		// or 405 with an Allow header when the path exists under other methods.
		// Run it against a scratch writer to learn which.
		var probe headerProbe
		h.ServeHTTP(&probe, r)
		if probe.status == http.StatusMethodNotAllowed {
			w.Header().Set("Allow", probe.Header().Get("Allow"))
			Problem(w, NewProblem(http.StatusMethodNotAllowed, CodeMethodNotAllowed,
				"The request method is not supported by this resource."))
			return
		}
		Problem(w, NewProblem(http.StatusNotFound, CodeNotFound, "No resource exists at this path."))
	})
}

// headerProbe is a ResponseWriter that keeps the status and headers and
// discards the body.
type headerProbe struct {
	header http.Header
	status int
}

func (p *headerProbe) Header() http.Header {
	if p.header == nil {
		p.header = make(http.Header)
	}
	return p.header
}

func (p *headerProbe) WriteHeader(status int) {
	if p.status == 0 {
		p.status = status
	}
}

func (p *headerProbe) Write(b []byte) (int, error) {
	p.WriteHeader(http.StatusOK)
	return len(b), nil
}
