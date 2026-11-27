import { setupServer } from 'msw/node'

import { defaultHandlers } from './handlers'

/**
 * Network-level API mock shared by all tests (started in `src/test/setup.ts`). Unhandled
 * requests fail the test. Override per test with `server.use(...)`; overrides are reset after
 * each test.
 */
export const server = setupServer(...defaultHandlers)
