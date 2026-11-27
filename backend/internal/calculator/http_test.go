package calculator

import (
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/iotest"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
)

const jsonType = "application/json"

func post(t *testing.T, contentType, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/calculations", strings.NewReader(body))
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	return serve(req)
}

func serve(req *http.Request) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	Register(mux)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}

func TestCalculationSuccess(t *testing.T) {
	tests := []struct {
		name, contentType, body, want string
	}{
		{"add", jsonType, `{"operation":"add","operands":[0.1,0.2]}`,
			`{"operation":"add","operands":[0.1,0.2],"result":0.3}`},
		{"subtract", jsonType, `{"operation":"subtract","operands":[10,4]}`,
			`{"operation":"subtract","operands":[10,4],"result":6}`},
		{"multiply", jsonType, `{"operation":"multiply","operands":[1.1,1.1]}`,
			`{"operation":"multiply","operands":[1.1,1.1],"result":1.21}`},
		{"divide", jsonType, `{"operation":"divide","operands":[10,4]}`,
			`{"operation":"divide","operands":[10,4],"result":2.5}`},
		{"power", jsonType, `{"operation":"power","operands":[2,10]}`,
			`{"operation":"power","operands":[2,10],"result":1024}`},
		{"sqrt", jsonType, `{"operation":"sqrt","operands":[16]}`,
			`{"operation":"sqrt","operands":[16],"result":4}`},
		{"percentage", jsonType, `{"operation":"percentage","operands":[15,200]}`,
			`{"operation":"percentage","operands":[15,200],"result":30}`},
		{"16-digit integer survives", jsonType, `{"operation":"add","operands":[999999999999999,2]}`,
			`{"operation":"add","operands":[999999999999999,2],"result":1000000000000001}`},
		{"negative zero never echoed", jsonType, `{"operation":"multiply","operands":[-0,5]}`,
			`{"operation":"multiply","operands":[0,5],"result":0}`},
		{"exponent notation accepted", jsonType, `{"operation":"multiply","operands":[1e3,2E-1]}`,
			`{"operation":"multiply","operands":[1000,0.2],"result":200}`},
		{"field order and whitespace are free", jsonType, " {\n \"operands\": [9], \"operation\": \"sqrt\" }\n",
			`{"operation":"sqrt","operands":[9],"result":3}`},
		{"charset parameter allowed", "application/json; charset=utf-8", `{"operation":"add","operands":[1,2]}`,
			`{"operation":"add","operands":[1,2],"result":3}`},
		{"media type is case-insensitive", "Application/JSON", `{"operation":"add","operands":[1,2]}`,
			`{"operation":"add","operands":[1,2],"result":3}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := post(t, tt.contentType, tt.body)
			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, want 200; body: %s", rec.Code, rec.Body)
			}
			if got := rec.Header().Get("Content-Type"); got != jsonType {
				t.Errorf("Content-Type = %q, want %q", got, jsonType)
			}
			if got := rec.Body.String(); got != tt.want {
				t.Errorf("body = %s, want %s", got, tt.want)
			}
		})
	}
}

func TestCalculationProblems(t *testing.T) {
	valid := `{"operation":"add","operands":[1,2]}`
	tests := []struct {
		name, contentType, body string
		status                  int
		code                    string
		detail                  string // checked when set
	}{
		// 400 invalid_json: the body is not a well-formed request.
		{"empty body", jsonType, ``, 400, codeInvalidJSON, ""},
		{"whitespace body", jsonType, "  \n", 400, codeInvalidJSON, ""},
		{"truncated JSON", jsonType, `{"operation":"add"`, 400, codeInvalidJSON, ""},
		{"malformed JSON", jsonType, `{"operation":"add",}`, 400, codeInvalidJSON, ""},
		{"trailing object", jsonType, valid + `{}`, 400, codeInvalidJSON, ""},
		{"trailing garbage", jsonType, valid + `x`, 400, codeInvalidJSON, ""},
		{"top-level array", jsonType, `[1,2]`, 400, codeInvalidJSON, "Request body must be a JSON object."},
		{"top-level null", jsonType, `null`, 400, codeInvalidJSON, `Field "operation" is required.`},
		{"operation wrong type", jsonType, `{"operation":1,"operands":[1,2]}`, 400, codeInvalidJSON,
			`Value at "/operation" has the wrong type.`},
		{"operands wrong type", jsonType, `{"operation":"add","operands":"1,2"}`, 400, codeInvalidJSON, ""},
		{"operand as string", jsonType, `{"operation":"add","operands":["1",2]}`, 400, codeInvalidJSON,
			`Value at "/operands/0" has the wrong type.`},
		{"operand null", jsonType, `{"operation":"add","operands":[1,null]}`, 400, codeInvalidJSON,
			`Field "operands" must contain only numbers.`},
		{"operand NaN literal", jsonType, `{"operation":"add","operands":[NaN,1]}`, 400, codeInvalidJSON, ""},
		{"unknown field", jsonType, `{"operation":"add","operands":[1,2],"x":1}`, 400, codeInvalidJSON,
			`Unknown field "x".`},
		{"field names are case-sensitive", jsonType, `{"Operation":"add","operands":[1,2]}`, 400, codeInvalidJSON, ""},
		{"duplicate field", jsonType, `{"operation":"add","operation":"sqrt","operands":[1,2]}`, 400, codeInvalidJSON,
			`Field "operation" appears more than once.`},
		{"missing operation", jsonType, `{"operands":[1,2]}`, 400, codeInvalidJSON, `Field "operation" is required.`},
		{"missing operands", jsonType, `{"operation":"add"}`, 400, codeInvalidJSON, `Field "operands" is required.`},
		{"null operands", jsonType, `{"operation":"add","operands":null}`, 400, codeInvalidJSON, ""},
		{"number above float64 range", jsonType, `{"operation":"add","operands":[1e400,1]}`, 400, codeInvalidJSON,
			`Number at "/operands/0" is outside the representable range.`},
		{"number below float64 range", jsonType, `{"operation":"add","operands":[1,-1e400]}`, 400, codeInvalidJSON, ""},

		// 400 unsupported_operation / invalid_operand_count: well-formed, but not a valid calculation.
		{"unknown operation", jsonType, `{"operation":"modulo","operands":[1,2]}`, 400, codeUnsupportedOperation,
			"Operation is not supported. Supported operations: add, divide, multiply, percentage, power, sqrt, subtract."},
		{"empty operation", jsonType, `{"operation":"","operands":[1,2]}`, 400, codeUnsupportedOperation, ""},
		{"too few operands", jsonType, `{"operation":"divide","operands":[1]}`, 400, codeInvalidOperandCount,
			`Operation "divide" takes exactly 2 operands.`},
		{"too many operands", jsonType, `{"operation":"sqrt","operands":[4,9]}`, 400, codeInvalidOperandCount,
			`Operation "sqrt" takes exactly 1 operand.`},
		{"no operands", jsonType, `{"operation":"add","operands":[]}`, 400, codeInvalidOperandCount, ""},

		// 413 and 415: transport limits.
		{"body over limit", jsonType, valid + strings.Repeat(" ", maxBodyBytes), 413, codePayloadTooLarge,
			"Request body must not exceed 4096 bytes."},
		{"missing content type", "", valid, 415, codeUnsupportedMediaType, "Content-Type must be application/json."},
		{"text/plain", "text/plain", valid, 415, codeUnsupportedMediaType, ""},
		{"json suffix type", "application/merge-patch+json", valid, 415, codeUnsupportedMediaType, ""},
		{"malformed content type", "application/", valid, 415, codeUnsupportedMediaType, ""},

		// 422: well-formed requests without a mathematical answer.
		{"division by zero", jsonType, `{"operation":"divide","operands":[10,0]}`, 422, codeDivisionByZero,
			"Division by zero is undefined."},
		{"zero to negative power", jsonType, `{"operation":"power","operands":[0,-1]}`, 422, codeDivisionByZero, ""},
		{"negative square root", jsonType, `{"operation":"sqrt","operands":[-4]}`, 422, codeNegativeSquareRoot, ""},
		{"undefined result", jsonType, `{"operation":"power","operands":[-8,0.3333333333333333]}`, 422, codeUndefinedResult, ""},
		{"result out of range", jsonType, `{"operation":"multiply","operands":[1e308,10]}`, 422, codeResultOutOfRange, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := post(t, tt.contentType, tt.body)
			p := decodeProblem(t, rec)
			if p.Status != tt.status || rec.Code != tt.status || p.Code != tt.code {
				t.Fatalf("got %d %q (body status %d), want %d %q; body: %s", rec.Code, p.Code, p.Status, tt.status, tt.code, rec.Body)
			}
			if tt.detail != "" && p.Detail != tt.detail {
				t.Errorf("detail = %q, want %q", p.Detail, tt.detail)
			}
		})
	}
}

func TestCalculationUnreadableBody(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/calculations", iotest.ErrReader(errors.New("connection reset")))
	req.Header.Set("Content-Type", jsonType)
	p := decodeProblem(t, serve(req))
	if p.Code != codeInvalidJSON || p.Detail != "Request body could not be read." {
		t.Errorf("got %q %q, want invalid_json with a generic detail", p.Code, p.Detail)
	}
}

func TestProblemForUnmappedErrorPanics(t *testing.T) {
	defer func() {
		if recover() == nil {
			t.Error("problemFor(unknown error) did not panic")
		}
	}()
	problemFor(errors.New("new domain error"))
}

// decodeProblem checks the RFC 9457 envelope and that the detail does not
// leak decoder internals, then returns the problem.
func decodeProblem(t *testing.T, rec *httptest.ResponseRecorder) respond.ProblemDetails {
	t.Helper()
	if got := rec.Header().Get("Content-Type"); got != "application/problem+json" {
		t.Fatalf("Content-Type = %q, want application/problem+json; body: %s", got, rec.Body)
	}
	var p respond.ProblemDetails
	if err := json.Unmarshal(rec.Body.Bytes(), &p, json.RejectUnknownMembers(true)); err != nil {
		t.Fatalf("decode problem: %v; body: %s", err, rec.Body)
	}
	if p.Type != "about:blank" || p.Title != respond.Title(rec.Code) || p.Detail == "" {
		t.Errorf("malformed problem envelope: %+v", p)
	}
	for _, leak := range []string{"json:", "jsontext", "float64", "calculator", "Go "} {
		if strings.Contains(p.Detail, leak) {
			t.Errorf("detail %q leaks internal text %q", p.Detail, leak)
		}
	}
	return p
}
