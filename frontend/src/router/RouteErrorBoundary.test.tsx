import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { createTestI18n } from '@/test'

import { RouteErrorBoundary } from './RouteErrorBoundary'

function renderAt(path: string, Page: () => never | null = () => null) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        ErrorBoundary: RouteErrorBoundary,
        children: [{ index: true, Component: Page }],
      },
    ],
    { initialEntries: [path] },
  )
  render(
    <I18nextProvider i18n={createTestI18n('en')}>
      <RouterProvider router={router} />
    </I18nextProvider>,
  )
}

describe('RouteErrorBoundary', () => {
  it('shows not found for an unknown URL, with a link home', () => {
    renderAt('/nope')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the calculator' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('shows a generic message when a page throws', () => {
    // React and the router log the caught error; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    renderAt('/', () => {
      throw new Error('boom')
    })

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
  })
})
