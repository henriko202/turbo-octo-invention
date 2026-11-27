import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@/test'

import { LanguageSwitcher } from './index'

describe('LanguageSwitcher', () => {
  it('shows the active language and switches to pt-BR with updated copy', async () => {
    const { user, i18n } = renderWithProviders(<LanguageSwitcher />, { language: 'en' })

    const english = screen.getByRole('radio', { name: 'English' })
    const portuguese = screen.getByRole('radio', { name: 'Portuguese (Brazil)' })

    expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument()
    expect(english).toHaveAttribute('aria-checked', 'true')
    expect(portuguese).toHaveAttribute('aria-checked', 'false')

    await user.click(portuguese)

    expect(i18n.language).toBe('pt-BR')
    expect(screen.getByRole('radiogroup', { name: 'Idioma' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Português (Brasil)' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('radio', { name: 'Inglês' })).toHaveAttribute('aria-checked', 'false')
  })

  it('keeps the current language selected when clicking the active option', async () => {
    const { user, i18n } = renderWithProviders(<LanguageSwitcher />, { language: 'pt-BR' })

    const portuguese = screen.getByRole('radio', { name: 'Português (Brasil)' })
    await user.click(portuguese)

    expect(i18n.language).toBe('pt-BR')
    expect(portuguese).toHaveAttribute('aria-checked', 'true')
  })

  it('blurs pointer clicks so keyboard input is not trapped on the toggle', async () => {
    const { user } = renderWithProviders(<LanguageSwitcher />, { language: 'en' })

    const portuguese = screen.getByRole('radio', { name: 'Portuguese (Brazil)' })
    await user.click(portuguese)

    expect(document.activeElement).not.toBe(portuguese)
  })
})
