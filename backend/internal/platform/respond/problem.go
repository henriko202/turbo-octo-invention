package respond

import "net/http"

// Codes shared by every feature. Feature-specific codes live with their
// feature.
const (
	CodeNotFound         = "not_found"
	CodeMethodNotAllowed = "method_not_allowed"
	CodeInternalError    = "internal_error"
)

// ProblemDetails is an RFC 9457 problem object. Code is an extension member
// holding a stable, machine-readable identifier that clients map to
// translated messages; Detail is a human-readable English sentence.
type ProblemDetails struct {
	Type   string `json:"type"`
	Title  string `json:"title"`
	Status int    `json:"status"`
	Code   string `json:"code"`
	Detail string `json:"detail"`
}

// rfc9110Titles holds the status phrases RFC 9110 renamed; net/http still
// returns the older RFC 7231 wording for these.
var rfc9110Titles = map[int]string{
	http.StatusRequestEntityTooLarge: "Content Too Large",
	http.StatusUnprocessableEntity:   "Unprocessable Content",
}

// Title returns the RFC 9110 reason phrase for status.
func Title(status int) string {
	if title, ok := rfc9110Titles[status]; ok {
		return title
	}
	return http.StatusText(status)
}

// NewProblem returns a problem whose title is the reason phrase for status.
func NewProblem(status int, code, detail string) ProblemDetails {
	return ProblemDetails{
		Type:   "about:blank",
		Title:  Title(status),
		Status: status,
		Code:   code,
		Detail: detail,
	}
}

// Problem writes p as an application/problem+json response.
func Problem(w http.ResponseWriter, p ProblemDetails) {
	write(w, p.Status, "application/problem+json", p)
}

// InternalError writes the generic 500 problem. It never describes the cause:
// that belongs in the logs, not in the response.
func InternalError(w http.ResponseWriter) {
	Problem(w, NewProblem(http.StatusInternalServerError, CodeInternalError,
		"The server encountered an unexpected error."))
}
