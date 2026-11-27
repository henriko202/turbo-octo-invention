import { z } from 'zod'

/** `200` body of `GET /health`: the server is up and answering. */
export const healthSchema = z.object({ status: z.literal('ok') })

export type Health = z.infer<typeof healthSchema>

/**
 * What the calculator's status light shows.
 *
 * - `checking`: no health answer yet (right after load). The light stays unlit, so it never
 *   claims up or down before it knows.
 * - `healthy`: the last health check succeeded.
 * - `calculating`: a calculation is in flight. Overrides the other states.
 * - `down`: the last health check failed, or the browser is offline.
 */
export type CalculatorStatus = 'checking' | 'healthy' | 'calculating' | 'down'
