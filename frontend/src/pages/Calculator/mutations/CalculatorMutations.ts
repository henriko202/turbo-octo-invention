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
 * by it. When the calculation got no answer at all, a healthy answer is dropped too, so the status
 * light does not show "healthy" while that check is in flight.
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
    onSettled: (_result, error) => {
      void (gotNoAnswer(error)
        ? CalculatorQueries.dropHealthyAnswer(queryClient)
        : CalculatorQueries.invalidateHealth(queryClient))
    },
  })
}

/** The request was sent and the server did not answer it (unreachable, or too slow). */
function gotNoAnswer(error: ApiError | null): boolean {
  return error?.code === 'network_error' || error?.code === 'timeout'
}

export const CalculatorMutations = { useCalculate } as const
