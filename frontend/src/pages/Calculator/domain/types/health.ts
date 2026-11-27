import { z } from 'zod'

/** `200` body of `GET /health`: the server is up and answering. */
export const healthSchema = z.object({ status: z.literal('ok') })

export type Health = z.infer<typeof healthSchema>

/**
 * What the calculator's status light shows.
 *
 * - `checking`: no health answer to go by: right after load, or after a calculation got no
 *   answer while the server was thought healthy. The light stays unlit, so it never claims up or
 *   down before it knows.
 * - `healthy`: the last health check succeeded.
 * - `calculating`: a calculation is in flight. Overrides the other states.
 * - `down`: the last health check failed.
 */
export type CalculatorStatus = 'checking' | 'healthy' | 'calculating' | 'down'
