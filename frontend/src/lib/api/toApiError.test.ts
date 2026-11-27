import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import { describe, expect, it } from 'vitest'

import { ApiError, isApiError } from './ApiError'
import { toApiError } from './toApiError'

const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig

function responseWith(status: number, data: unknown): AxiosResponse {
  return { status, statusText: '', data, headers: {}, config }
}

function axiosError(init: { code?: string; request?: unknown; response?: AxiosResponse }) {
  return new AxiosError('failed', init.code, config, init.request, init.response)
}

describe('toApiError', () => {
  it('parses a problem body into code, status and detail', () => {
    const error = toApiError(
      axiosError({
        code: AxiosError.ERR_BAD_REQUEST,
        request: {},
        response: responseWith(422, {
          type: 'about:blank',
          title: 'Unprocessable Content',
          status: 422,
          code: 'division_by_zero',
          detail: 'Division by zero is undefined.',
        }),
      }),
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      name: 'ApiError',
      code: 'division_by_zero',
      status: 422,
      detail: 'Division by zero is undefined.',
      message: 'Division by zero is undefined.',
    })
  })

  it('keeps the HTTP status over the status in the body', () => {
    const error = toApiError(
      axiosError({
        request: {},
        response: responseWith(500, { status: 200, code: 'internal_error' }),
      }),
    )
    expect(error).toMatchObject({ code: 'internal_error', status: 500, detail: undefined })
  })

  it.each([
    ['an HTML page', '<html>Bad gateway</html>'],
    ['an empty body', ''],
    ['JSON without a code', { title: 'Oops', status: 500 }],
    ['a non-string code', { code: 42 }],
  ])('maps an error response with %s to unknown_error, keeping the status', (_, data) => {
    const error = toApiError(axiosError({ request: {}, response: responseWith(502, data) }))
    expect(error).toMatchObject({ code: 'unknown_error', status: 502 })
  })

  it('maps a timeout to timeout', () => {
    const error = toApiError(axiosError({ code: AxiosError.ETIMEDOUT, request: {} }))
    expect(error).toMatchObject({ code: 'timeout', status: undefined })
  })

  it('maps a request without response to network_error', () => {
    const error = toApiError(axiosError({ code: AxiosError.ERR_NETWORK, request: {} }))
    expect(error).toMatchObject({ code: 'network_error', status: undefined })
  })

  it('maps an Axios error raised before sending to unknown_error', () => {
    expect(toApiError(axiosError({ code: AxiosError.ERR_BAD_OPTION }))).toMatchObject({
      code: 'unknown_error',
    })
  })

  it('maps anything that is not an Axios error to unknown_error and keeps it as cause', () => {
    const cause = new TypeError('boom')
    const error = toApiError(cause)
    expect(error).toMatchObject({ code: 'unknown_error', cause })
    expect(toApiError('a string')).toMatchObject({ code: 'unknown_error' })
  })

  it('returns an ApiError unchanged', () => {
    const original = new ApiError({ code: 'invalid_response' })
    expect(toApiError(original)).toBe(original)
  })
})

describe('isApiError', () => {
  it('recognizes only ApiError instances', () => {
    expect(isApiError(new ApiError({ code: 'timeout' }))).toBe(true)
    expect(isApiError(new Error('timeout'))).toBe(false)
    expect(isApiError({ code: 'timeout' })).toBe(false)
  })
})
