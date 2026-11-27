package calculator

import (
	"math"
	"strconv"
)

const (
	// significantDigits is DBL_DIG: any decimal number with at most 15
	// significant digits survives a round trip through float64 unchanged, so
	// it is the precision float64 arithmetic can honestly promise.
	significantDigits = 15

	// maxExactInteger is 2^53. Every integer up to this magnitude has an exact
	// float64 representation, so it carries no binary noise to remove.
	maxExactInteger = 1 << 53
)

// normalize prepares a finite result for display.
//
// Decimal fractions such as 0.1 have no exact binary form, so float64
// arithmetic leaks noise: 0.1 + 0.2 is 0.30000000000000004 and 1.1 × 1.1 is
// 1.2100000000000002. Rounding to 15 significant digits removes that noise.
//
// Integers up to 2^53 are exact and are returned untouched, because rounding
// them would destroy real digits: 999999999999999 + 2 must stay
// 1000000000000001, which has 16 significant digits.
//
// Zero is always returned as +0 so that "-0" never reaches a client.
func normalize(x float64) float64 {
	if x == 0 {
		return 0 // -0 == 0, so this also clears the sign bit
	}
	if x == math.Trunc(x) && math.Abs(x) <= maxExactInteger {
		return x
	}
	rounded, err := strconv.ParseFloat(strconv.FormatFloat(x, 'g', significantDigits, 64), 64)
	if err != nil {
		// Only magnitudes next to math.MaxFloat64 get here: rounding them up
		// to 15 digits overflows. x itself is finite, so keep it.
		return x
	}
	return rounded
}
