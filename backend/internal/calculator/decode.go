package calculator

import (
	"encoding/json/jsontext"
	"encoding/json/v2"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"slices"
	"strconv"
)

// maxBodyBytes bounds the request body. A valid request is well under 200
// bytes; 4 KiB leaves room for whitespace and long decimal literals.
const maxBodyBytes = 4 << 10

// calculationRequest uses pointers so a missing or null field can be told
// apart from a zero value: {"operands":[1,null]} must not become [1, 0].
type calculationRequest struct {
	Operation *string    `json:"operation"`
	Operands  []*float64 `json:"operands"`
}

var errUnsupportedMediaType = errors.New("calculator: content type is not application/json")

// invalidJSONError reports a body that does not match the request schema.
// detail is safe to show to clients.
type invalidJSONError struct{ detail string }

func (e *invalidJSONError) Error() string { return "calculator: invalid request body: " + e.detail }

func invalidJSON(format string, args ...any) error {
	return &invalidJSONError{detail: fmt.Sprintf(format, args...)}
}

// decodeCalculation reads a calculation request. It fails with
// errUnsupportedMediaType, *http.MaxBytesError or *invalidJSONError.
func decodeCalculation(w http.ResponseWriter, r *http.Request) (Operation, []float64, error) {
	if !isJSONContentType(r.Header.Get("Content-Type")) {
		return "", nil, errUnsupportedMediaType
	}

	var req calculationRequest
	// UnmarshalRead rejects trailing data, duplicate names and invalid UTF-8;
	// RejectUnknownMembers adds unknown names. Names match case-sensitively.
	body := http.MaxBytesReader(w, r.Body, maxBodyBytes)
	if err := json.UnmarshalRead(body, &req, json.RejectUnknownMembers(true)); err != nil {
		if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
			return "", nil, err
		}
		return "", nil, describeJSONError(err)
	}

	switch {
	case req.Operation == nil:
		return "", nil, invalidJSON(`Field "operation" is required.`)
	case req.Operands == nil:
		return "", nil, invalidJSON(`Field "operands" is required.`)
	case slices.Contains(req.Operands, nil):
		return "", nil, invalidJSON(`Field "operands" must contain only numbers.`)
	}
	operands := make([]float64, len(req.Operands))
	for i, x := range req.Operands {
		operands[i] = *x
	}
	return Operation(*req.Operation), operands, nil
}

// isJSONContentType accepts application/json with any parameters, such as
// charset=utf-8.
func isJSONContentType(header string) bool {
	mediaType, _, err := mime.ParseMediaType(header)
	return err == nil && mediaType == "application/json"
}

// describeJSONError turns a decoding error into a client-safe sentence. The
// decoder's own messages name Go types, so they are never passed through.
func describeJSONError(err error) error {
	if e, ok := errors.AsType[*json.SemanticError](err); ok {
		switch at := strconv.Quote(string(e.JSONPointer)); {
		case errors.Is(e.Err, json.ErrUnknownName):
			return invalidJSON("Unknown field %q.", e.JSONPointer.LastToken())
		case errors.Is(e.Err, strconv.ErrRange):
			return invalidJSON("Number at %s is outside the representable range.", at)
		case e.JSONPointer == "":
			return invalidJSON("Request body must be a JSON object.")
		default:
			return invalidJSON("Value at %s has the wrong type.", at)
		}
	}
	if e, ok := errors.AsType[*jsontext.SyntacticError](err); ok {
		switch {
		case errors.Is(e.Err, io.ErrUnexpectedEOF):
			return invalidJSON("Request body is empty or ends before the JSON value is complete.")
		case errors.Is(e.Err, jsontext.ErrDuplicateName):
			return invalidJSON("Field %q appears more than once.", e.JSONPointer.LastToken())
		default:
			return invalidJSON("Request body is not valid JSON (error at byte %d).", e.ByteOffset)
		}
	}
	// Reading the body failed for another reason, e.g. the client disconnected.
	return invalidJSON("Request body could not be read.")
}
