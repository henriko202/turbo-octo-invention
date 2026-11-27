/**
 * Error codes produced on the client, for failures where there is no usable server problem body.
 *
 * - `network_error`: the request was sent but no response arrived (server down, offline, DNS...).
 * - `timeout`: no response within the client timeout.
 * - `invalid_request`: the client refused to send a payload that does not match the API contract.
 * - `invalid_response`: a success response whose body does not match the API contract.
 * - `unknown_error`: anything else, including error responses without a parseable problem body.
 */
export const CLIENT_ERROR_CODES = [
  'network_error',
  'timeout',
  'invalid_request',
  'invalid_response',
  'unknown_error',
] as const

export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number]

/**
 * Server error codes that any endpoint of the API can return (transport/protocol level, not
 * domain specific). Feature-specific codes are declared by the feature that owns them.
 */
export const COMMON_SERVER_ERROR_CODES = [
  'invalid_json',
  'payload_too_large',
  'unsupported_media_type',
  'not_found',
  'method_not_allowed',
  'internal_error',
] as const

export type CommonServerErrorCode = (typeof COMMON_SERVER_ERROR_CODES)[number]

/** Every error code that is not owned by a specific feature. */
export const COMMON_API_ERROR_CODES = [...CLIENT_ERROR_CODES, ...COMMON_SERVER_ERROR_CODES] as const

export type CommonApiErrorCode = ClientErrorCode | CommonServerErrorCode

export interface ApiErrorInit {
  /** Machine-readable code: the server's problem `code`, or one of {@link CLIENT_ERROR_CODES}. */
  code: string
  /** HTTP status, when a response was received. */
  status?: number
  /** Human-readable explanation from the server (English, not for display). */
  detail?: string
  cause?: unknown
}

/**
 * The single error type every API call rejects with. Callers never see raw Axios errors: the
 * shared client converts each failure with {@link toApiError} (see `client.ts`).
 */
export class ApiError extends Error {
  override readonly name = 'ApiError'
  readonly code: string
  readonly status: number | undefined
  readonly detail: string | undefined

  constructor({ code, status, detail, cause }: ApiErrorInit) {
    super(detail ?? code, { cause })
    this.code = code
    this.status = status
    this.detail = detail
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}
