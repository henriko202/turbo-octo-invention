import { http, HttpResponse } from 'msw'

import { env } from '@/lib/env'

/** Absolute-path URL of an API endpoint, as the app requests it (`/api/v1` + `path`). */
export function apiUrl(path: string): string {
  return `${env.VITE_API_BASE_URL}${path}`
}

export const calculationsUrl = apiUrl('/calculations')

/** `GET /health`. The default handler answers healthy; make it look down with `HttpResponse.error()`. */
export const healthUrl = apiUrl('/health')

/** An RFC 9457 problem response, shaped like the Go API's. */
export function problemResponse(status: number, code: string, detail?: string) {
  return HttpResponse.json(
    { type: 'about:blank', title: 'Error', status, code, detail },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

interface CalculationBody {
  operation: string
  operands: number[]
}

const fakeOperations: Record<string, (operands: number[]) => number> = {
  add: ([a = 0, b = 0]) => a + b,
  subtract: ([a = 0, b = 0]) => a - b,
  multiply: ([a = 0, b = 0]) => a * b,
  divide: ([a = 0, b = 0]) => a / b,
  power: ([a = 0, b = 0]) => a ** b,
  percentage: ([a = 0, b = 0]) => (a * b) / 100,
  sqrt: ([a = 0]) => Math.sqrt(a),
}

/**
 * A fake of the Go API, good enough for tests: computes results (rounded to 15 significant
 * digits; the server also keeps integers up to 2^53 exact, this does not) and returns the
 * server's problem for division by zero and negative square roots. Tests that need a specific
 * response override it with `server.use(...)`.
 */
export const defaultHandlers = [
  http.post(calculationsUrl, async ({ request }) => {
    const body = (await request.json()) as CalculationBody
    const [first, second] = body.operands
    if (body.operation === 'divide' && second === 0) {
      return problemResponse(422, 'division_by_zero', 'Division by zero is undefined.')
    }
    if (body.operation === 'sqrt' && first !== undefined && first < 0) {
      return problemResponse(422, 'negative_square_root', 'Square root of a negative number.')
    }
    const operation = fakeOperations[body.operation]
    if (!operation) return problemResponse(400, 'unsupported_operation', 'Unsupported operation.')

    const result = Number(operation(body.operands).toPrecision(15))
    return HttpResponse.json({ ...body, result })
  }),
  http.get(healthUrl, () => HttpResponse.json({ status: 'ok' })),
]
