package calculator

import (
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
)

// Problem codes owned by the calculator. Clients depend on them; never
// rename one.
const (
	codeInvalidJSON          = "invalid_json"
	codeUnsupportedOperation = "unsupported_operation"
	codeInvalidOperandCount  = "invalid_operand_count"
	codePayloadTooLarge      = "payload_too_large"
	codeUnsupportedMediaType = "unsupported_media_type"
	codeDivisionByZero       = "division_by_zero"
	codeNegativeSquareRoot   = "negative_square_root"
	codeUndefinedResult      = "undefined_result"
	codeResultOutOfRange     = "result_out_of_range"
)

// problemFor maps every error the endpoint can produce to its problem.
// 400 means the request breaks the schema; 422 means it is well-formed but
// has no mathematical answer.
func problemFor(err error) respond.ProblemDetails {
	if e, ok := errors.AsType[*invalidJSONError](err); ok {
		return respond.NewProblem(http.StatusBadRequest, codeInvalidJSON, e.detail)
	}
	if e, ok := errors.AsType[*http.MaxBytesError](err); ok {
		return respond.NewProblem(http.StatusRequestEntityTooLarge, codePayloadTooLarge,
			fmt.Sprintf("Request body must not exceed %d bytes.", e.Limit))
	}
	if e, ok := errors.AsType[*OperandCountError](err); ok {
		return respond.NewProblem(http.StatusBadRequest, codeInvalidOperandCount,
			fmt.Sprintf("Operation %q takes exactly %s.", e.Operation, pluralOperands(e.Want)))
	}

	switch {
	case errors.Is(err, errUnsupportedMediaType):
		return respond.NewProblem(http.StatusUnsupportedMediaType, codeUnsupportedMediaType,
			"Content-Type must be application/json.")
	case errors.Is(err, ErrUnsupportedOperation):
		return respond.NewProblem(http.StatusBadRequest, codeUnsupportedOperation,
			"Operation is not supported. Supported operations: "+supportedOperations()+".")
	case errors.Is(err, ErrDivisionByZero):
		return respond.NewProblem(http.StatusUnprocessableEntity, codeDivisionByZero,
			"Division by zero is undefined.")
	case errors.Is(err, ErrNegativeSquareRoot):
		return respond.NewProblem(http.StatusUnprocessableEntity, codeNegativeSquareRoot,
			"The square root of a negative number is not a real number.")
	case errors.Is(err, ErrUndefinedResult):
		return respond.NewProblem(http.StatusUnprocessableEntity, codeUndefinedResult,
			"The result is not a real number.")
	case errors.Is(err, ErrResultOutOfRange):
		return respond.NewProblem(http.StatusUnprocessableEntity, codeResultOutOfRange,
			"The result is too large to represent.")
	}
	// Reaching this line means an error was added without a mapping. The
	// recovery middleware logs it and answers 500.
	panic(fmt.Errorf("calculator: no problem mapping for error: %w", err))
}

func pluralOperands(n int) string {
	if n == 1 {
		return "1 operand"
	}
	return fmt.Sprintf("%d operands", n)
}

func supportedOperations() string {
	names := make([]string, 0, len(operations))
	for _, op := range Operations() {
		names = append(names, string(op))
	}
	return strings.Join(names, ", ")
}
