package calculator

import (
	"errors"
	"fmt"
)

// Errors returned by Calculate. Callers match them with errors.Is.
var (
	ErrUnsupportedOperation = errors.New("calculator: unsupported operation")
	ErrDivisionByZero       = errors.New("calculator: division by zero")
	ErrNegativeSquareRoot   = errors.New("calculator: square root of a negative number")
	ErrUndefinedResult      = errors.New("calculator: result is not a real number")
	ErrResultOutOfRange     = errors.New("calculator: result is out of range")
)

// OperandCountError reports that an operation received the wrong number of
// operands.
type OperandCountError struct {
	Operation Operation
	Want, Got int
}

func (e *OperandCountError) Error() string {
	return fmt.Sprintf("calculator: %s takes %d operand(s), got %d", e.Operation, e.Want, e.Got)
}
