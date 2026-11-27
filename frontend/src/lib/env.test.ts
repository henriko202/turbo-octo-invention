import { describe, expect, it } from 'vitest'

import { DEFAULT_API_BASE_URL, parseEnv } from './env'

describe('parseEnv', () => {
  it('defaults the API base URL to the same-origin prefix', () => {
    expect(parseEnv({}).VITE_API_BASE_URL).toBe(DEFAULT_API_BASE_URL)
    expect(DEFAULT_API_BASE_URL).toBe('/api/v1')
  })

  it('treats a blank value as unset', () => {
    expect(parseEnv({ VITE_API_BASE_URL: '  ' }).VITE_API_BASE_URL).toBe('/api/v1')
  })

  it.each(['/api/v2', 'https://api.example.com/v1', 'http://localhost:8080/api/v1'])(
    'accepts %s',
    (value) => {
      expect(parseEnv({ VITE_API_BASE_URL: value }).VITE_API_BASE_URL).toBe(value)
    },
  )

  it.each(['api/v1', 'ftp://example.com', 'not a url'])(
    'rejects %s with a readable error',
    (value) => {
      expect(() => parseEnv({ VITE_API_BASE_URL: value })).toThrow(
        /Invalid environment variables:[\s\S]*VITE_API_BASE_URL/,
      )
    },
  )

  it('ignores unrelated variables', () => {
    expect(parseEnv({ MODE: 'test', VITE_OTHER: 'x' })).toEqual({ VITE_API_BASE_URL: '/api/v1' })
  })
})
