import { useMutation } from '@tanstack/react-query'

import type { ApiError } from '@/lib/api'

import type { CalculationRequest, CalculationResult } from '../domain'
import { calculate } from '../requests/calculate'

/**
 * Runs one calculation on the server. Not retried (mutation default). Nothing is cached:
 * every calculation is a one-off command.
 */
function useCalculate() {
  return useMutation<CalculationResult, ApiError, CalculationRequest>({ mutationFn: calculate })
}

export const CalculatorMutations = { useCalculate } as const
