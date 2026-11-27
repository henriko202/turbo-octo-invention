import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderHookWithProviders } from '@/test'

import { useCalculatorFormat } from './useCalculatorFormat'

describe('useCalculatorFormat', () => {
  it('formats with the current language', () => {
    const { result } = renderHookWithProviders(() => useCalculatorFormat())

    expect(result.current.locale).toBe('en')
    expect(result.current.formatValue(1234.5)).toBe('1,234.5')
    expect(result.current.formatEntry('1234.50')).toBe('1,234.50')
    expect(result.current.formatDisplay({ kind: 'entry', entry: '0.' })).toBe('0.')
  })

  it('formats pt-BR numbers', () => {
    const { result } = renderHookWithProviders(() => useCalculatorFormat(), { language: 'pt-BR' })

    expect(result.current.locale).toBe('pt-BR')
    expect(result.current.formatValue(1234.5)).toBe('1.234,5')
    expect(result.current.formatDisplay({ kind: 'entry', entry: '0.' })).toBe('0,')
  })

  it('follows language changes and keeps the formatters stable otherwise', async () => {
    const { result, rerender, i18n } = renderHookWithProviders(() => useCalculatorFormat())
    const first = result.current
    rerender()
    expect(result.current).toBe(first)

    await act(async () => {
      await i18n.changeLanguage('pt-BR')
    })

    expect(result.current.locale).toBe('pt-BR')
    expect(result.current.formatValue(0.5)).toBe('0,5')
  })
})
