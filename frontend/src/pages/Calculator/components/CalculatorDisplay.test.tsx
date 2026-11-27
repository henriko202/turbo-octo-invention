import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@/test'

import { CalculatorDisplay } from './CalculatorDisplay'

describe('CalculatorDisplay', () => {
  it('renders the expression and primary value with status semantics', () => {
    renderWithProviders(
      <CalculatorDisplay
        value="25"
        expressionText="12.5 × 2 ="
        isCompleted={true}
        errorMessage={null}
        isPending={false}
      />,
    )

    expect(screen.getByLabelText('Expression')).toHaveTextContent('12.5 × 2 =')
    const output = screen.getByRole('status', { name: 'Result' })
    expect(output).toHaveTextContent('25')
    expect(output).toHaveAttribute('aria-busy', 'false')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    ['123', 'text-4xl'],
    ['1,234,567,890', 'text-2xl'],
    ['-1.23456789012e+25', 'text-xl'],
    ['-123,456,789,012,345.6', 'text-lg'],
  ])('scales down typography for %s to %s', (value, expectedClass) => {
    renderWithProviders(
      <CalculatorDisplay
        value={value}
        expressionText={null}
        isCompleted={false}
        errorMessage={null}
        isPending={false}
      />,
    )

    expect(screen.getByRole('status', { name: 'Result' })).toHaveClass(expectedClass)
  })

  it('marks the readout busy and dims it while calculating without rendering pending copy', () => {
    renderWithProviders(
      <CalculatorDisplay
        value="9"
        expressionText="√9"
        isCompleted={false}
        errorMessage={null}
        isPending={true}
      />,
    )

    const output = screen.getByRole('status', { name: 'Result' })
    expect(output).toHaveAttribute('aria-busy', 'true')
    expect(output).toHaveClass('opacity-60')
    expect(screen.queryByText(/calculating/i)).not.toBeInTheDocument()
  })

  it('announces error messages with alert semantics', () => {
    renderWithProviders(
      <CalculatorDisplay
        value="0"
        expressionText="1 ÷ 0"
        isCompleted={false}
        errorMessage="Cannot divide by zero. Enter another divisor or clear."
        isPending={false}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Cannot divide by zero. Enter another divisor or clear.',
    )
  })
})
