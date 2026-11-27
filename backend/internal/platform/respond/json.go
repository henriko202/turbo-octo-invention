// Package respond writes JSON and RFC 9457 problem responses. It knows
// nothing about any feature.
package respond

import (
	"encoding/json/v2"
	"fmt"
	"net/http"
	"strconv"
)

// JSON writes v as an application/json response with the given status.
func JSON(w http.ResponseWriter, status int, v any) {
	write(w, status, "application/json", v)
}

// write encodes v before touching w, so an encoding failure leaves the
// response unwritten. Such a failure is a programming error (a type that
// cannot be represented in JSON), so it panics and the recovery middleware
// answers with a 500 problem and logs it.
func write(w http.ResponseWriter, status int, contentType string, v any) {
	body, err := json.Marshal(v)
	if err != nil {
		panic(fmt.Errorf("respond: encode %T: %w", v, err))
	}
	h := w.Header()
	h.Set("Content-Type", contentType)
	h.Set("Content-Length", strconv.Itoa(len(body)))
	w.WriteHeader(status)
	_, _ = w.Write(body) // a failed write means the client went away; nothing left to do
}
