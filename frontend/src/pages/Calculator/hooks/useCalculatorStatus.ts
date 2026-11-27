import type { CalculatorStatus } from '../domain'
import { CalculatorQueries } from '../queries/CalculatorQueries'

/**
 * Status of the calculator's server connection, for the status light.
 *
 * Precedence: `calculating` while `isPending`; `down` when the last health check failed or the
 * check is paused because the browser is offline; `healthy` when the last check succeeded;
 * `checking` before the first answer.
 *
 * "Last check failed" is not just `isError`. A failed refetch after a success keeps
 * `status: 'error'` (`isRefetchError`), but a refetch after a failed *first* load resets the
 * query to `status: 'pending'` while it runs, which would flash `checking` on every poll during
 * an outage. `errorUpdateCount > 0` without data covers that case.
 *
 * @param isPending A calculation is in flight (`useCalculator().isPending`).
 */
export function useCalculatorStatus(isPending: boolean): CalculatorStatus {
  const { status, fetchStatus, errorUpdateCount } = CalculatorQueries.useHealth()

  if (isPending) return 'calculating'
  const lastCheckFailed = status === 'error' || (status === 'pending' && errorUpdateCount > 0)
  if (lastCheckFailed || fetchStatus === 'paused') return 'down'
  if (status === 'success') return 'healthy'
  return 'checking'
}
