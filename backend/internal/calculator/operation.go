// Package calculator is the calculation feature: the arithmetic rules, the
// HTTP endpoint that exposes them, and the mapping between the two.
//
// The domain half (this file, errors.go, normalize.go) has no knowledge of
// HTTP and can be exercised by calling Calculate directly.
package calculator

import (
	"fmt"
	"maps"
	"math"
	"slices"
)

// Operation names a calculation the service can perform.
type Operation string

// The supported operations. Their wire names are part of the public API.
const (
	Add        Operation = "add"
	Subtract   Operation = "subtract"
	Multiply   Operation = "multiply"
	Divide     Operation = "divide"
	Power      Operation = "power"
	Sqrt       Operation = "sqrt"
	Percentage Operation = "percentage"
)

// operation describes how many operands an operation takes and how to
// evaluate it. Evaluators may return a domain error for inputs that have no
// answer; NaN and ±Inf results are rejected centrally by Calculate.
type operation struct {
	arity int
	eval  func(x []float64) (float64, error)
}

// operations is the single registry of supported operations.
var operations = map[Operation]operation{
	Add:        binary(func(a, b float64) (float64, error) { return a + b, nil }),
	Subtract:   binary(func(a, b float64) (float64, error) { return a - b, nil }),
	Multiply:   binary(func(a, b float64) (float64, error) { return a * b, nil }),
	Divide:     binary(divide),
	Power:      binary(power),
	Sqrt:       unary(sqrt),
	Percentage: binary(percentage),
}

// Operations returns the supported operations in alphabetical order.
func Operations() []Operation {
	return slices.Sorted(maps.Keys(operations))
}

// Calculate applies op to operands and returns the normalized result.
//
// It returns ErrUnsupportedOperation, an *OperandCountError, or one of the
// errors that mark a mathematically undefined or unrepresentable result.
func Calculate(op Operation, operands []float64) (float64, error) {
	spec, ok := operations[op]
	if !ok {
		return 0, fmt.Errorf("%w: %q", ErrUnsupportedOperation, op)
	}
	if len(operands) != spec.arity {
		return 0, &OperandCountError{Operation: op, Want: spec.arity, Got: len(operands)}
	}

	result, err := spec.eval(operands)
	switch {
	case err != nil:
		return 0, err
	case math.IsNaN(result):
		return 0, ErrUndefinedResult
	case math.IsInf(result, 0):
		return 0, ErrResultOutOfRange
	}
	return normalize(result), nil
}

func unary(f func(a float64) (float64, error)) operation {
	return operation{arity: 1, eval: func(x []float64) (float64, error) { return f(x[0]) }}
}

func binary(f func(a, b float64) (float64, error)) operation {
	return operation{arity: 2, eval: func(x []float64) (float64, error) { return f(x[0], x[1]) }}
}

// divide rejects every zero divisor, including 0 ÷ 0 and division by -0:
// IEEE 754 would answer ±Inf or NaN, which a calculator should not display.
func divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return a / b, nil
}

// power follows math.Pow, so 0^0 is 1. Zero raised to a negative power is
// 1 ÷ 0^|b| and is reported as division by zero rather than +Inf.
func power(a, b float64) (float64, error) {
	if a == 0 && b < 0 {
		return 0, ErrDivisionByZero
	}
	return math.Pow(a, b), nil
}

// sqrt accepts -0, whose square root is (negative) zero, and rejects every
// other negative input instead of returning NaN.
func sqrt(a float64) (float64, error) {
	if a < 0 {
		return 0, ErrNegativeSquareRoot
	}
	return math.Sqrt(a), nil
}

// percentage returns a percent of b. Multiplying first keeps results such as
// 10% of 50 exact; when a × b overflows although the answer itself fits,
// dividing first avoids a spurious out-of-range error.
func percentage(a, b float64) (float64, error) {
	if p := a * b; !math.IsInf(p, 0) {
		return p / 100, nil
	}
	return a / 100 * b, nil
}
