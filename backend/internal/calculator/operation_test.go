package calculator

import (
	"errors"
	"math"
	"slices"
	"testing"
)

var negZero = math.Copysign(0, -1)

func TestCalculate(t *testing.T) {
	tests := []struct {
		name     string
		op       Operation
		operands []float64
		want     float64
	}{
		{"add", Add, []float64{2, 3}, 5},
		{"add hides binary noise", Add, []float64{0.1, 0.2}, 0.3},
		{"add keeps 16-digit exact integer", Add, []float64{999999999999999, 2}, 1000000000000001},
		{"add negative zeros gives positive zero", Add, []float64{negZero, negZero}, 0},
		{"add negatives", Add, []float64{-1.5, -2.25}, -3.75},

		{"subtract", Subtract, []float64{10, 4}, 6},
		{"subtract hides binary noise", Subtract, []float64{0.3, 0.1}, 0.2},
		{"subtract to negative", Subtract, []float64{4, 10}, -6},
		{"subtract zero from negative zero", Subtract, []float64{negZero, 0}, 0},

		{"multiply", Multiply, []float64{6, 7}, 42},
		{"multiply hides binary noise", Multiply, []float64{1.1, 1.1}, 1.21},
		{"multiply zero by negative gives positive zero", Multiply, []float64{0, -5}, 0},
		{"multiply underflow becomes zero", Multiply, []float64{1e-200, 1e-200}, 0},

		{"divide", Divide, []float64{10, 4}, 2.5},
		{"divide repeating decimal", Divide, []float64{1, 3}, 0.333333333333333},
		{"divide negative", Divide, []float64{-9, 3}, -3},
		{"divide zero by negative gives positive zero", Divide, []float64{0, -5}, 0},
		{"divide underflow becomes zero", Divide, []float64{1e-308, 1e308}, 0},

		{"power", Power, []float64{2, 10}, 1024},
		{"power zero to zero is one", Power, []float64{0, 0}, 1},
		{"power negative exponent", Power, []float64{2, -2}, 0.25},
		{"power negative base integer exponent", Power, []float64{-8, 3}, -512},
		{"power fractional exponent", Power, []float64{9, 0.5}, 3},
		{"power irrational result is rounded", Power, []float64{2, 0.5}, 1.4142135623731},
		{"power one to huge exponent", Power, []float64{1, 1e308}, 1},
		{"power negative zero base gives positive zero", Power, []float64{negZero, 3}, 0},
		{"power zero to negative zero is one", Power, []float64{0, negZero}, 1},
		{"power underflow becomes zero", Power, []float64{10, -400}, 0},

		{"sqrt", Sqrt, []float64{16}, 4},
		{"sqrt irrational result is rounded", Sqrt, []float64{2}, 1.4142135623731},
		{"sqrt zero", Sqrt, []float64{0}, 0},
		{"sqrt negative zero gives positive zero", Sqrt, []float64{negZero}, 0},

		{"percentage", Percentage, []float64{10, 50}, 5},
		{"percentage fractional percent", Percentage, []float64{12.5, 80}, 10},
		{"percentage negative percent", Percentage, []float64{-20, 50}, -10},
		{"percentage hides binary noise", Percentage, []float64{0.1, 0.3}, 0.0003},
		{"percentage survives intermediate overflow", Percentage, []float64{1e308, 50}, 5e307},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Calculate(tt.op, tt.operands)
			if err != nil {
				t.Fatalf("Calculate(%s, %v) error = %v", tt.op, tt.operands, err)
			}
			// Compare bits so that -0 never passes for 0.
			if math.Float64bits(got) != math.Float64bits(tt.want) {
				t.Errorf("Calculate(%s, %v) = %v, want %v", tt.op, tt.operands, got, tt.want)
			}
		})
	}
}

func TestCalculateErrors(t *testing.T) {
	tests := []struct {
		name     string
		op       Operation
		operands []float64
		want     error
	}{
		{"unknown operation", "modulo", []float64{1, 2}, ErrUnsupportedOperation},
		{"empty operation", "", []float64{1, 2}, ErrUnsupportedOperation},
		{"operation names are case-sensitive", "ADD", []float64{1, 2}, ErrUnsupportedOperation},

		{"divide by zero", Divide, []float64{10, 0}, ErrDivisionByZero},
		{"divide by negative zero", Divide, []float64{10, negZero}, ErrDivisionByZero},
		{"divide zero by zero", Divide, []float64{0, 0}, ErrDivisionByZero},
		{"zero to negative power", Power, []float64{0, -1}, ErrDivisionByZero},
		{"negative zero to negative power", Power, []float64{negZero, -2}, ErrDivisionByZero},

		{"sqrt negative", Sqrt, []float64{-1}, ErrNegativeSquareRoot},
		{"sqrt tiny negative", Sqrt, []float64{-1e-300}, ErrNegativeSquareRoot},

		{"negative base fractional exponent", Power, []float64{-8, 1.0 / 3}, ErrUndefinedResult},
		{"negative base half exponent", Power, []float64{-2, 0.5}, ErrUndefinedResult},

		{"add overflow", Add, []float64{1e308, 1e308}, ErrResultOutOfRange},
		{"subtract overflow", Subtract, []float64{-1e308, 1e308}, ErrResultOutOfRange},
		{"multiply overflow", Multiply, []float64{1e200, 1e200}, ErrResultOutOfRange},
		{"divide overflow", Divide, []float64{1e308, 1e-10}, ErrResultOutOfRange},
		{"power overflow", Power, []float64{10, 400}, ErrResultOutOfRange},
		{"power overflow to negative infinity", Power, []float64{-10, 309}, ErrResultOutOfRange},
		{"percentage overflow", Percentage, []float64{1e308, 1e308}, ErrResultOutOfRange},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Calculate(tt.op, tt.operands)
			if !errors.Is(err, tt.want) {
				t.Fatalf("Calculate(%s, %v) = %v, %v; want error %v", tt.op, tt.operands, got, err, tt.want)
			}
		})
	}
}

func TestCalculateOperandCount(t *testing.T) {
	tests := []struct {
		op       Operation
		operands []float64
		want     int
	}{
		{Add, []float64{1}, 2},
		{Subtract, []float64{1, 2, 3}, 2},
		{Multiply, nil, 2},
		{Divide, []float64{}, 2},
		{Power, []float64{2}, 2},
		{Sqrt, []float64{4, 9}, 1},
		{Sqrt, nil, 1},
		{Percentage, []float64{50}, 2},
	}
	for _, tt := range tests {
		_, err := Calculate(tt.op, tt.operands)
		got, ok := errors.AsType[*OperandCountError](err)
		if !ok {
			t.Errorf("Calculate(%s, %v) error = %v, want *OperandCountError", tt.op, tt.operands, err)
			continue
		}
		want := OperandCountError{Operation: tt.op, Want: tt.want, Got: len(tt.operands)}
		if *got != want {
			t.Errorf("Calculate(%s, %v) error = %+v, want %+v", tt.op, tt.operands, *got, want)
		}
	}
}

func TestOperations(t *testing.T) {
	want := []Operation{Add, Divide, Multiply, Percentage, Power, Sqrt, Subtract}
	if got := Operations(); !slices.Equal(got, want) {
		t.Errorf("Operations() = %v, want %v", got, want)
	}
}
