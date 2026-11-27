import { useQuery, type Query, type QueryClient } from '@tanstack/react-query'

import type { ApiError } from '@/lib/api'

import type { Health } from '../domain'
import { getHealth } from '../requests/getHealth'

/** Poll interval while the server answers. */
export const HEALTH_POLL_INTERVAL_MS = 10_000

/** Poll interval while health checks fail, so a recovery shows up quickly. */
export const HEALTH_FAILING_POLL_INTERVAL_MS = 3_000

const calculatorQueryKeys = {
  all: ['calculator'] as const,
  health: () => [...calculatorQueryKeys.all, 'health'] as const,
}

function healthPollInterval(query: Query<Health, ApiError>): number {
  return query.state.status === 'error' ? HEALTH_FAILING_POLL_INTERVAL_MS : HEALTH_POLL_INTERVAL_MS
}

/**
 * Polls `GET /health` while the tab is visible ({@link HEALTH_POLL_INTERVAL_MS}, or
 * {@link HEALTH_FAILING_POLL_INTERVAL_MS} while failing), and checks again whenever the window
 * regains focus or the browser reconnects, however recent the last answer is.
 *
 * Not retried: the app-wide policy retries network errors twice, which would hide an outage for
 * several seconds. The next poll is the retry.
 *
 * `networkMode: 'always'`: the check runs even when the browser reports itself offline.
 * `navigator.onLine` says whether the machine has a network, not whether this server is
 * reachable (it often is, on localhost), so the request's own outcome is the only evidence used.
 */
function useHealth() {
  return useQuery<Health, ApiError>({
    queryKey: calculatorQueryKeys.health(),
    queryFn: ({ signal }) => getHealth(signal),
    networkMode: 'always',
    retry: false,
    refetchInterval: healthPollInterval,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
}

/**
 * Cache helper: checks health again now. Only active queries refetch, so this is a no-op when
 * nothing shows the status.
 *
 * A check already in flight is cancelled first: it started before whatever prompted this one.
 * Invalidating alone cancels it only when the query holds data; without data (no answer yet, or
 * only failures) TanStack Query would wait for the older check instead of starting a new one.
 */
async function invalidateHealth(queryClient: QueryClient): Promise<void> {
  const queryKey = calculatorQueryKeys.health()
  await queryClient.cancelQueries({ queryKey })
  await queryClient.invalidateQueries({ queryKey })
}

/**
 * Cache helper: forgets a healthy answer and checks again now. For when a request got no answer
 * from the server: until the new check settles the status is unknown, so a stale "healthy" must
 * not stay on screen. A failed answer is kept while it is rechecked: "down" is still the best
 * evidence, and resetting it would blank the light on every failed calculation of an outage.
 */
function dropHealthyAnswer(queryClient: QueryClient): Promise<void> {
  const queryKey = calculatorQueryKeys.health()
  return queryClient.getQueryState(queryKey)?.status === 'success'
    ? queryClient.resetQueries({ queryKey })
    : invalidateHealth(queryClient)
}

export const CalculatorQueries = { useHealth, invalidateHealth, dropHealthyAnswer } as const
