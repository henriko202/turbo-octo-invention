package calculator

import (
	"math"
	"testing"
)

func TestNormalize(t *testing.T) {
	tests := []struct {
		name string
		in   float64
		want float64
	}{
		{"removes noise from 0.1+0.2", 0.1 + 0.2, 0.3},
		{"removes noise from 1.1*1.1", 1.1 * 1.1, 1.21},
		{"removes negative noise", -0.1 - 0.2, -0.3},
		{"keeps a short decimal", 123.456, 123.456},
		{"rounds to 15 significant digits", 1.0 / 3, 0.333333333333333},
		{"keeps 16-digit integer below 2^53", 1000000000000001, 1000000000000001},
		{"keeps integer just below 2^53", maxExactInteger - 1, maxExactInteger - 1},
		{"keeps 2^53", maxExactInteger, maxExactInteger},
		{"keeps -2^53", -maxExactInteger, -maxExactInteger},
		{"rounds integer above 2^53", maxExactInteger + 2, 9.00719925474099e15},
		{"keeps large round integer", 1e20, 1e20},
		{"turns negative zero into zero", negZero, 0},
		{"keeps zero", 0, 0},
		{"keeps the smallest subnormal", math.SmallestNonzeroFloat64, math.SmallestNonzeroFloat64},
		{"keeps MaxFloat64 when rounding would overflow", math.MaxFloat64, math.MaxFloat64},
		{"keeps -MaxFloat64 when rounding would overflow", -math.MaxFloat64, -math.MaxFloat64},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := normalize(tt.in); math.Float64bits(got) != math.Float64bits(tt.want) {
				t.Errorf("normalize(%v) = %v, want %v", tt.in, got, tt.want)
			}
		})
	}
}

// FuzzNormalize checks the invariants every result relies on: finite in,
// finite out; never -0; idempotent; and never moved by more than rounding to
// 15 significant digits can explain.
func FuzzNormalize(f *testing.F) {
	for _, seed := range []float64{0, negZero, 0.1 + 0.2, 1.0 / 3, maxExactInteger, math.MaxFloat64, math.SmallestNonzeroFloat64, -1e-300} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, x float64) {
		if math.IsNaN(x) || math.IsInf(x, 0) {
			t.Skip("normalize only receives finite results")
		}
		got := normalize(x)
		switch {
		case math.IsNaN(got) || math.IsInf(got, 0):
			t.Fatalf("normalize(%v) = %v, want finite", x, got)
		case got == 0 && math.Signbit(got):
			t.Fatalf("normalize(%v) = -0", x)
		case normalize(got) != got:
			t.Fatalf("normalize is not idempotent: normalize(%v) = %v, normalize(%v) = %v", x, got, got, normalize(got))
		case math.Abs(got-x) > 6e-15*math.Abs(x): // half a unit in the 15th digit, plus slack
			t.Fatalf("normalize(%v) = %v moved by more than rounding allows", x, got)
		}
	})
}
