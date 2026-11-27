/** Build-time environment variables read by the app (see `src/lib/env.ts`). */
interface ImportMetaEnv {
  /** Base URL of the REST API. Defaults to the same-origin `/api/v1`. */
  readonly VITE_API_BASE_URL?: string
}
