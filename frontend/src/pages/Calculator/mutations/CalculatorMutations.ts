import { useMutation, useQueryClient } from '@tanstack/react-query'

import type { ApiError } from '@/lib/api'

import type { CalculationRequest, CalculationResult } from '../domain'
import { CalculatorQueries } from '../queries/CalculatorQueries'
import { calculate } from '../requests/calculate'

/**
 * Runs one calculation on the server. Not retried (mutation default). Nothing is cached:
 * every calculation is a one-off command.
 *
 * A settled calculation is fresh evidence about the server, so it triggers a health check right
 * away instead of waiting for the next poll. The check is not awaited: the result is not delayed
 * by it.
 *
 * `networkMode: 'always'`: by default a mutation started while the browser reports itself
 * offline is parked until it reconnects, which would leave the calculator pending with no error.
 * The request is sent regardless and fails as `network_error` when the server is unreachable.
 */
function useCalculate() {
  const queryClient = useQueryClient()
  return useMutation<CalculationResult, ApiError, CalculationRequest>({
    mutationFn: calculate,
    networkMode: 'always',
    onSettled: () => {
      void CalculatorQueries.invalidateHealth(queryClient)
    },
  })
}

export const CalculatorMutations = { useCalculate } as const
