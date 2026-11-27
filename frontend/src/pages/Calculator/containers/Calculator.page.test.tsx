import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { calculationsUrl, renderWithProviders, server } from '@/test'

import CalculatorPage from './Calculator.page'

function keypad() {
  return within(screen.getByRole('group', { name: 'Keypad' }))
}

describe('CalculatorPage (placeholder)', () => {
  it('renders the display and every key', () => {
    renderWithProviders(<CalculatorPage />)

    expect(screen.getByRole('heading', { name: 'Calculator' })).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Result' })).toHaveTextContent('0')
    expect(keypad().getAllByRole('button')).toHaveLength(22)
  })

  it('calculates with on-screen keys against the API', async () => {
    const { user } = renderWithProviders(<CalculatorPage />)
    const keys = keypad()

    await user.click(keys.getByRole('button', { name: '1' }))
    await user.click(keys.getByRole('button', { name: '2' }))
    await user.click(keys.getByRole('button', { name: 'Decimal point' }))
    await user.click(keys.getByRole('button', { name: '5' }))
    await user.click(keys.getByRole('button', { name: 'Multiply' }))
    await user.click(keys.getByRole('button', { name: '2' }))

    expect(screen.getByLabelText('Expression')).toHaveTextContent('12.5 ×')

    await user.click(keys.getByRole('button', { name: 'Equals' }))

    expect(await screen.findByLabelText('Expression')).toHaveTextContent('12.5 × 2 =')
    expect(screen.getByRole('status', { name: 'Result' })).toHaveTextContent('25')
  })

  it('works from the keyboard and formats for pt-BR', async () => {
    const { user } = renderWithProviders(<CalculatorPage />, { language: 'pt-BR' })

    await user.keyboard('1234,5')
    expect(screen.getByRole('status', { name: 'Resultado' })).toHaveTextContent('1.234,5')

    await user.keyboard('{Escape}')
    expect(screen.getByRole('status', { name: 'Resultado' })).toHaveTextContent(/^0$/)
  })

  it('shows the pending state and the translated server error', async () => {
    const { user } = renderWithProviders(<CalculatorPage />)

    await user.keyboard('1/0{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot divide by zero.')
    expect(screen.getByLabelText('Expression')).toHaveTextContent('1 ÷ 0')
  })

  it('marks the display busy while calculating', async () => {
    let release: () => void = () => undefined
    server.use(
      http.post(
        calculationsUrl,
        () =>
          new Promise<Response>((resolve) => {
            release = () => {
              resolve(HttpResponse.json({ operation: 'sqrt', operands: [9], result: 3 }))
            }
          }),
      ),
    )
    const { user } = renderWithProviders(<CalculatorPage />)

    await user.click(screen.getByRole('button', { name: '9' }))
    await user.click(screen.getByRole('button', { name: 'Square root' }))

    expect(screen.getByRole('status', { name: 'Result' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByText('Calculating…')).toBeInTheDocument()

    release()

    expect(await screen.findByLabelText('Expression')).toHaveTextContent('√9 =')
    expect(screen.getByRole('status', { name: 'Result' })).toHaveAttribute('aria-busy', 'false')
  })
})
