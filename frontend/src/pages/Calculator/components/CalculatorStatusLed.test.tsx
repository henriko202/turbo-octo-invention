import { act, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@/test'

import type { CalculatorStatus } from '../domain'
import { CalculatorStatusLed } from './CalculatorStatusLed'

function renderLedHarness(initialStatus: CalculatorStatus) {
  let updateStatus: (next: CalculatorStatus) => void = () => undefined

  function Harness() {
    const [status, setStatus] = useState<CalculatorStatus>(initialStatus)
    updateStatus = setStatus
    return <CalculatorStatusLed status={status} />
  }

  const rendered = renderWithProviders(<Harness />)
  const liveRegion = rendered.container.querySelector('[aria-live="polite"]')
  expect(liveRegion).not.toBeNull()

  return {
    ...rendered,
    liveRegion: liveRegion as HTMLElement,
    setStatus: (next: CalculatorStatus) => {
      act(() => {
        updateStatus(next)
      })
    },
  }
}

describe('CalculatorStatusLed', () => {
  it.each<[CalculatorStatus, string]>([
    ['checking', 'Checking server'],
    ['healthy', 'Server healthy'],
    ['calculating', 'Calculating'],
    ['down', 'Server unavailable'],
  ])('renders %s with accessible name, tooltip, and data-status', (status, expectedLabel) => {
    renderWithProviders(<CalculatorStatusLed status={status} />, { language: 'en' })

    const led = screen.getByRole('img', { name: expectedLabel })
    expect(led).toHaveAttribute('data-status', status)
    expect(screen.getByRole('tooltip')).toHaveTextContent(expectedLabel)
  })

  it.each<[CalculatorStatus, string]>([
    ['checking', 'Verificando servidor'],
    ['healthy', 'Servidor disponível'],
    ['calculating', 'Calculando'],
    ['down', 'Servidor indisponível'],
  ])('translates %s into pt-BR', (status, expectedLabel) => {
    renderWithProviders(<CalculatorStatusLed status={status} />, { language: 'pt-BR' })

    expect(screen.getByRole('img', { name: expectedLabel })).toHaveAttribute('data-status', status)
    expect(screen.getByRole('tooltip')).toHaveTextContent(expectedLabel)
  })

  it('stays silent during initial boot and normal calculations', () => {
    const { liveRegion, setStatus } = renderLedHarness('checking')

    expect(liveRegion).toHaveTextContent('')

    setStatus('healthy')
    expect(liveRegion).toHaveTextContent('')

    setStatus('calculating')
    expect(liveRegion).toHaveTextContent('')

    setStatus('healthy')
    expect(liveRegion).toHaveTextContent('')
  })

  it('politely announces entering down and recovering back to healthy', () => {
    const { liveRegion, setStatus } = renderLedHarness('healthy')

    expect(liveRegion).toHaveTextContent('')

    setStatus('down')
    expect(liveRegion).toHaveTextContent('Server unavailable')

    // Reconnecting passes through checking/calculating without announcing them.
    setStatus('checking')
    expect(liveRegion).toHaveTextContent('Server unavailable')

    setStatus('calculating')
    expect(liveRegion).toHaveTextContent('Server unavailable')

    setStatus('down')
    expect(liveRegion).toHaveTextContent('Server unavailable')

    setStatus('healthy')
    expect(liveRegion).toHaveTextContent('Server healthy')

    // Subsequent calculations clear the recovery announcement rather than repeating it.
    setStatus('calculating')
    expect(liveRegion).toHaveTextContent('')

    setStatus('healthy')
    expect(liveRegion).toHaveTextContent('')
  })

  it('announces when mounted directly in the down state and when it later recovers', () => {
    const { liveRegion, setStatus } = renderLedHarness('down')

    expect(liveRegion).toHaveTextContent('Server unavailable')

    setStatus('healthy')
    expect(liveRegion).toHaveTextContent('Server healthy')
  })
})
