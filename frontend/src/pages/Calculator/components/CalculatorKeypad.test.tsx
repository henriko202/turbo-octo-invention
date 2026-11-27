import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@/test'

import type { CalculatorKey } from '../domain'
import { CalculatorKeypad } from './CalculatorKeypad'

describe('CalculatorKeypad', () => {
  it('renders all 22 keys with translated accessible names and English decimal glyph', () => {
    const onPress = vi.fn<(key: CalculatorKey) => void>()

    renderWithProviders(
      <CalculatorKeypad
        decimalSeparator="."
        activeOperation={null}
        activeKeyId={null}
        onPress={onPress}
      />,
      { language: 'en' },
    )

    const group = screen.getByRole('group', { name: 'Keypad' })
    expect(within(group).getAllByRole('button')).toHaveLength(22)
    expect(within(group).getByRole('button', { name: 'Decimal point' })).toHaveTextContent('.')
  })

  it('renders the comma decimal key in pt-BR and highlights the active operator', () => {
    const onPress = vi.fn<(key: CalculatorKey) => void>()

    renderWithProviders(
      <CalculatorKeypad
        decimalSeparator=","
        activeOperation="multiply"
        activeKeyId={null}
        onPress={onPress}
      />,
      { language: 'pt-BR' },
    )

    const group = screen.getByRole('group', { name: 'Teclado' })
    expect(within(group).getByRole('button', { name: 'Vírgula decimal' })).toHaveTextContent(',')
    expect(within(group).getByRole('button', { name: 'Multiplicar' })).toHaveAttribute(
      'data-active',
      'true',
    )
  })

  it('blurs pointer clicks so subsequent Space presses do not re-trigger the clicked key', async () => {
    const onPress = vi.fn<(key: CalculatorKey) => void>()
    const { user } = renderWithProviders(
      <CalculatorKeypad
        decimalSeparator="."
        activeOperation={null}
        activeKeyId={null}
        onPress={onPress}
      />,
    )

    const seven = screen.getByRole('button', { name: '7' })
    await user.click(seven)

    expect(onPress).toHaveBeenCalledExactlyOnceWith({ type: 'digit', digit: '7' })
    expect(document.activeElement).not.toBe(seven)

    await user.keyboard(' ')
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('allows keyboard-only activation via Tab and Space', async () => {
    const onPress = vi.fn<(key: CalculatorKey) => void>()
    const { user } = renderWithProviders(
      <CalculatorKeypad
        decimalSeparator="."
        activeOperation={null}
        activeKeyId={null}
        onPress={onPress}
      />,
    )

    const clear = screen.getByRole('button', { name: 'Clear' })
    clear.focus()
    await user.keyboard(' ')

    expect(onPress).toHaveBeenCalledExactlyOnceWith({ type: 'clear' })
    expect(document.activeElement).toBe(clear)
  })
})
