import { AlertCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

export interface CalculatorDisplayProps {
  /** Locale-formatted current entry or computed result. */
  readonly value: string
  /** Locale-formatted expression above the primary value, or `null` when none is active. */
  readonly expressionText: string | null
  /** True when the displayed value is a newly completed calculation result. */
  readonly isCompleted: boolean
  /** Translated error message for the last failed calculation, or `null`. */
  readonly errorMessage: string | null
  /** True while a calculation request is in flight. */
  readonly isPending: boolean
}

function getValueSizeClass(length: number): string {
  if (length <= 9) return 'text-4xl sm:text-[2.75rem]'
  if (length <= 12) return 'text-3xl sm:text-4xl'
  if (length <= 16) return 'text-2xl sm:text-3xl'
  if (length <= 20) return 'text-xl sm:text-2xl'
  return 'text-lg sm:text-xl'
}

/**
 * Recessed instrument display showing the secondary expression line, primary tabular readout,
 * calm delayed pending status, and a fixed-reserve inline error slot that never shifts the keypad.
 */
export function CalculatorDisplay({
  value,
  expressionText,
  isCompleted,
  errorMessage,
  isPending,
}: CalculatorDisplayProps) {
  const { t } = useTranslation('calculator')

  return (
    <div className="mb-3.5 rounded-2xl border border-display-border bg-display px-4 py-3 shadow-[inset_0_1px_2px_rgb(0_0_0/0.05)] sm:mb-4 sm:px-5 sm:py-4">
      <div className="flex min-h-6 items-center justify-between gap-2">
        {isPending && (
          <span className="calc-pending-reveal inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-primary" />
            {t('display.pending')}
          </span>
        )}

        <p
          aria-label={t('display.expressionLabel')}
          title={expressionText ?? undefined}
          className="ml-auto min-w-0 truncate text-right text-sm font-medium text-muted-foreground tabular-nums"
        >
          {expressionText}
        </p>
      </div>

      <div className="mt-1 flex h-12 items-center justify-end overflow-x-auto sm:h-14">
        <output
          aria-label={t('display.label')}
          aria-busy={isPending}
          className={cn(
            'block max-w-full text-right leading-none font-semibold tracking-tight whitespace-nowrap text-foreground tabular-nums transition-opacity duration-150',
            getValueSizeClass(value.length),
            isPending && 'opacity-60',
            isCompleted && 'calc-result-settle',
          )}
        >
          {value}
        </output>
      </div>

      <div
        className={cn(
          'mt-2 flex min-h-10 items-center border-t pt-1.5 transition-colors',
          errorMessage ? 'border-destructive/20' : 'border-transparent',
        )}
      >
        {errorMessage && (
          <p
            role="alert"
            className="calc-error-enter flex items-start gap-1.5 text-xs leading-snug font-medium text-destructive"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        )}
      </div>
    </div>
  )
}
