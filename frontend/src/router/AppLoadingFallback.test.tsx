import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AppLoadingFallback } from './AppLoadingFallback'

describe('AppLoadingFallback', () => {
  it('announces loading and renders no text, so no untranslated copy can flash', () => {
    render(<AppLoadingFallback />)

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(status.textContent).toBe('')
  })
})
