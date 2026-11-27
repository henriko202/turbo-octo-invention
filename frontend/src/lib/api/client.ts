import axios from 'axios'

import { env } from '@/lib/env'

import { toApiError } from './toApiError'

/** Client-side timeout for every API call. */
export const API_TIMEOUT_MS = 10_000

/**
 * The one Axios instance of the app. Every failure it produces is an {@link ApiError}.
 *
 * Requests are relative to `VITE_API_BASE_URL` (default `/api/v1`, same origin, no CORS).
 */
export const apiClient = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { Accept: 'application/json, application/problem+json' },
  transitional: { clarifyTimeoutError: true },
})

apiClient.interceptors.response.use(undefined, (error: unknown) =>
  Promise.reject(toApiError(error)),
)
