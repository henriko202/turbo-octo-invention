import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@/test'

import { AppLayout } from './AppLayout'

describe('AppLayout', () => {
  it('renders banner and main landmarks and updates copy when switching language', async () => {
    const { user } = renderWithProviders(<AppLayout />, { language: 'en' })

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByText('Calculator')).toBeInTheDocument()
    expect(document.title).toBe('Calculator')

    await user.click(screen.getByRole('radio', { name: 'Portuguese (Brazil)' }))

    expect(screen.getByText('Calculadora')).toBeInTheDocument()
    expect(document.title).toBe('Calculadora')
  })
})
