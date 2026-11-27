import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  render,
  renderHook,
  type RenderHookResult,
  type RenderOptions,
  type RenderResult,
} from '@testing-library/react'
import { userEvent, type UserEvent } from '@testing-library/user-event'
import type { i18n as I18n } from 'i18next'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'

import type { SupportedLanguage } from '@/lib/i18n/config'

import { createTestI18n } from './i18n'

/** A QueryClient for one test: no retries, nothing garbage-collected mid-test. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  })
}

export interface ProvidersOptions {
  /** Initial URL. Default `/`. */
  route?: string
  /** Language of the synchronous test i18n instance. Default `en`. */
  language?: SupportedLanguage
  /** Defaults to a fresh {@link createTestQueryClient}. */
  queryClient?: QueryClient
}

export interface RenderWithProvidersOptions extends ProvidersOptions {
  /** Route pattern the element is mounted at (to test params). Default `*`. */
  path?: string
  renderOptions?: Omit<RenderOptions, 'wrapper'>
}

export interface ProvidersContext {
  queryClient: QueryClient
  i18n: I18n
}

function createProviders({
  language = 'en',
  queryClient = createTestQueryClient(),
}: ProvidersOptions) {
  const i18n = createTestI18n(language)
  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
      </QueryClientProvider>
    )
  }
  return { Providers, queryClient, i18n }
}

/**
 * Renders `ui` the way the app does: fresh QueryClient, i18n ready synchronously with the real
 * `en` (or `pt-BR`) translations, and a data router (memory history) so router hooks work.
 *
 * @example
 * const { user } = renderWithProviders(<CalculatorPage />)
 * await user.click(screen.getByRole('button', { name: '7' }))
 */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/', path = '*', renderOptions, ...options }: RenderWithProvidersOptions = {},
): RenderResult &
  ProvidersContext & { user: UserEvent; router: ReturnType<typeof createMemoryRouter> } {
  const { Providers, queryClient, i18n } = createProviders(options)
  const router = createMemoryRouter([{ path, element: ui }], { initialEntries: [route] })
  const user = userEvent.setup()
  const result = render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
    renderOptions,
  )
  return { ...result, user, router, queryClient, i18n }
}

/** Renders a hook inside the same providers (router: a `MemoryRouter` at `route`). */
export function renderHookWithProviders<Result, Props>(
  hook: (props: Props) => Result,
  { route = '/', ...options }: ProvidersOptions = {},
): RenderHookResult<Result, Props> & ProvidersContext {
  const { Providers, queryClient, i18n } = createProviders(options)
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <Providers>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </Providers>
    )
  }
  return { ...renderHook(hook, { wrapper: Wrapper }), queryClient, i18n }
}
