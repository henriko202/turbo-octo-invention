import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'

import { server } from './msw/server'

beforeAll(() => {
  // MSW 3 renamed v2's `onUnhandledRequest` to `onUnhandledFrame`: any request without a
  // handler fails the test instead of leaking to the network.
  server.listen({ onUnhandledFrame: 'error' })
})

afterEach(() => {
  // Vitest globals are off, so Testing Library cannot register its automatic cleanup.
  cleanup()
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})
