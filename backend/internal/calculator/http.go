package calculator

import (
	"net/http"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
)

// Register mounts the calculator's routes on mux.
func Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/v1/calculations", handleCalculate)
}

type calculationResponse struct {
	Operation Operation `json:"operation"`
	Operands  []float64 `json:"operands"`
	Result    float64   `json:"result"`
}

func handleCalculate(w http.ResponseWriter, r *http.Request) {
	op, operands, err := decodeCalculation(w, r)
	if err != nil {
		respond.Problem(w, problemFor(err))
		return
	}
	result, err := Calculate(op, operands)
	if err != nil {
		respond.Problem(w, problemFor(err))
		return
	}
	respond.JSON(w, http.StatusOK, calculationResponse{
		Operation: op,
		Operands:  withoutNegativeZero(operands),
		Result:    result,
	})
}

// withoutNegativeZero replaces -0 with 0 so the echoed operands, like the
// result, never contain "-0".
func withoutNegativeZero(xs []float64) []float64 {
	out := make([]float64, len(xs))
	for i, x := range xs {
		if x != 0 {
			out[i] = x
		}
	}
	return out
}
