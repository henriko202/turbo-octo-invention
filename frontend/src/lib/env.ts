import { z } from 'zod'

/** Same-origin API prefix: the Vite dev server proxies it, and in production the Go server serves the SPA. */
export const DEFAULT_API_BASE_URL = '/api/v1'

const envSchema = z.object({
  VITE_API_BASE_URL: z
    .string()
    .trim()
    .optional()
    // Unset and blank both mean "use the default".
    .transform((value) => (value === undefined || value === '' ? DEFAULT_API_BASE_URL : value))
    .pipe(
      z.union([
        z.string().startsWith('/', 'Must be an absolute path such as /api/v1'),
        z.url({ protocol: /^https?$/, error: 'Must be an http(s) URL' }),
      ]),
    ),
})

/** Validated, typed view of the `VITE_*` variables the app reads. */
export type Env = z.infer<typeof envSchema>

/**
 * Validates raw environment variables.
 *
 * @throws {Error} With a readable list of problems when a variable is malformed, so a bad build
 * configuration fails at startup instead of producing confusing request errors later.
 */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw)
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`)
  }
  return result.data
}

export const env: Env = parseEnv(import.meta.env)
