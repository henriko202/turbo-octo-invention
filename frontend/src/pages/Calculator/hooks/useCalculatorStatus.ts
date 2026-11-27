import type { CalculatorStatus } from '../domain'
import { CalculatorQueries } from '../queries/CalculatorQueries'

/**
 * Status of the calculator's server connection, for the status light.
 *
 * Precedence: `calculating` while `isPending`; `down` when the last health check failed;
 * `healthy` when the last check succeeded; `checking` while there is no answer to go by (before
 * the first one, or after `CalculatorQueries.dropHealthyAnswer`). The browser's own
 * online/offline flag is not consulted: checks always run (see `CalculatorQueries.useHealth`).
 *
 * "Last check failed" is not just `isError`. A failed refetch after a success keeps
 * `status: 'error'` (`isRefetchError`), but a refetch after a failed *first* load resets the
 * query to `status: 'pending'` while it runs, which would flash `checking` on every poll during
 * an outage. `errorUpdateCount > 0` without data covers that case.
 *
 * @param isPending A calculation is in flight (`useCalculator().isPending`).
 */
export function useCalculatorStatus(isPending: boolean): CalculatorStatus {
  const { status, errorUpdateCount } = CalculatorQueries.useHealth()

  if (isPending) return 'calculating'
  const lastCheckFailed = status === 'error' || (status === 'pending' && errorUpdateCount > 0)
  if (lastCheckFailed) return 'down'
  if (status === 'success') return 'healthy'
  return 'checking'
}
