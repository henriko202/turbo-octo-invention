import { QueryClient } from '@tanstack/react-query'

import { isApiError } from '@/lib/api'

const MAX_QUERY_RETRIES = 2

/**
 * Retry policy for queries: only failures that may succeed on a second attempt are retried
 * (no response, timeout, 5xx). Client errors (4xx) and contract violations are deterministic.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false
  if (!isApiError(error)) return false
  if (error.code === 'network_error' || error.code === 'timeout') return true
  return error.status !== undefined && error.status >= 500
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
      // Mutations are not idempotent in general; the caller decides whether to try again.
      mutations: { retry: false },
    },
  })
}

/** The app-wide client. Tests create their own with `createQueryClient` (see `src/test`). */
export const queryClient = createQueryClient()
