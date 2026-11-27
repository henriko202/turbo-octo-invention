import { Delete } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

import {
  CALCULATOR_KEYS,
  type CalculatorKey,
  type CalculatorKeyDefinition,
  type CalculatorKeyId,
  type InfixOperation,
} from '../domain'

type KeyTier = 'digit' | 'utility' | 'operator' | 'destructive' | 'primary'

interface KeyLayoutSlot {
  readonly id: CalculatorKeyId
  readonly tier: KeyTier
  readonly colSpan?: 2
}

/**
 * 6×4 keypad arrangement covering all 22 keys:
 * - Row 1: Reset & edit strip (`C`, `⌫`)
 * - Row 2: Extended operations (`%`, `xʸ`, `√`) + `÷`
 * - Rows 3–5: Standard 3×3 numeric pad + right-hand operator spine (`×`, `−`, `+`)
 * - Row 6: Sign toggle, zero, locale decimal separator, primary equals (`=`)
 */
const KEYPAD_LAYOUT: readonly KeyLayoutSlot[] = [
  { id: 'clear', tier: 'destructive', colSpan: 2 },
  { id: 'backspace', tier: 'utility', colSpan: 2 },
  { id: 'percentage', tier: 'utility' },
  { id: 'power', tier: 'utility' },
  { id: 'sqrt', tier: 'utility' },
  { id: 'divide', tier: 'operator' },
  { id: 'digit7', tier: 'digit' },
  { id: 'digit8', tier: 'digit' },
  { id: 'digit9', tier: 'digit' },
  { id: 'multiply', tier: 'operator' },
  { id: 'digit4', tier: 'digit' },
  { id: 'digit5', tier: 'digit' },
  { id: 'digit6', tier: 'digit' },
  { id: 'subtract', tier: 'operator' },
  { id: 'digit1', tier: 'digit' },
  { id: 'digit2', tier: 'digit' },
  { id: 'digit3', tier: 'digit' },
  { id: 'add', tier: 'operator' },
  { id: 'toggleSign', tier: 'utility' },
  { id: 'digit0', tier: 'digit' },
  { id: 'decimal', tier: 'digit' },
  { id: 'equals', tier: 'primary' },
]

const KEY_BY_ID = new Map<CalculatorKeyId, CalculatorKeyDefinition>(
  CALCULATOR_KEYS.map((definition) => [definition.id, definition]),
)

const TIER_CLASSES: Record<KeyTier, string> = {
  digit:
    'border-border/75 bg-key-digit text-key-digit-foreground hover:bg-key-digit-hover text-lg font-medium shadow-[0_1px_0_rgb(0_0_0/0.04)] sm:text-xl',
  utility:
    'border-border/70 bg-key-utility text-key-utility-foreground hover:bg-key-utility-hover text-base font-medium sm:text-lg',
  operator:
    'border-border/75 bg-key-operator text-key-operator-foreground hover:bg-key-operator-hover text-xl font-medium sm:text-2xl',
  destructive:
    'border-destructive/20 bg-key-destructive text-key-destructive-foreground hover:bg-key-destructive-hover text-base font-semibold tracking-wide sm:text-lg',
  primary:
    'border-primary/80 bg-primary text-primary-foreground hover:bg-primary/90 text-xl font-semibold shadow-xs sm:text-2xl',
}

function renderKeyFace(id: CalculatorKeyId, decimalSeparator: string): ReactNode {
  switch (id) {
    case 'digit0':
    case 'digit1':
    case 'digit2':
    case 'digit3':
    case 'digit4':
    case 'digit5':
    case 'digit6':
    case 'digit7':
    case 'digit8':
    case 'digit9':
      return id.slice(5)
    case 'decimal':
      return decimalSeparator
    case 'add':
      return '+'
    case 'subtract':
      return '−'
    case 'multiply':
      return '×'
    case 'divide':
      return '÷'
    case 'power':
      return (
        <span>
          x<sup className="ml-0.5 text-[0.65em]">y</sup>
        </span>
      )
    case 'percentage':
      return '%'
    case 'sqrt':
      return '√'
    case 'toggleSign':
      return '±'
    case 'backspace':
      return <Delete className="size-5" aria-hidden="true" />
    case 'clear':
      return 'C'
    case 'equals':
      return '='
  }
}

export interface CalculatorKeypadProps {
  /** Active locale decimal separator (`.` in `en`, `,` in `pt-BR`). */
  readonly decimalSeparator: string
  /** Currently selected pending binary operator, highlighted visually on the keypad. */
  readonly activeOperation: InfixOperation | null
  /** Key id briefly highlighted to echo a physical keyboard press. */
  readonly activeKeyId: CalculatorKeyId | null
  /** Invoked when any key is activated by pointer or keyboard. */
  readonly onPress: (key: CalculatorKey) => void
}

/**
 * Tactile 22-key calculator keypad. Pointer clicks blur the button after dispatching so subsequent
 * physical-keyboard presses (`Space`, `Enter`) never unexpectedly re-activate a clicked key.
 *
 * The keys are plain `<button>`s, not the shared `Button`: every key state is styled per tier
 * here, and a `Button` variant adds hover colours of its own that the tier classes do not replace.
 */
export function CalculatorKeypad({
  decimalSeparator,
  activeOperation,
  activeKeyId,
  onPress,
}: CalculatorKeypadProps) {
  const { t } = useTranslation(['calculator', 'common'])

  function handleKeyClick(event: MouseEvent<HTMLButtonElement>, key: CalculatorKey) {
    if (event.detail > 0) {
      event.currentTarget.blur()
    }
    onPress(key)
  }

  return (
    <div role="group" aria-label={t('keypad.label')} className="grid grid-cols-4 gap-2 sm:gap-2.5">
      {KEYPAD_LAYOUT.map(({ id, tier, colSpan }) => {
        const definition = KEY_BY_ID.get(id)
        if (!definition) return null

        const isSelectedOperator = activeOperation === id
        const isKeyboardPressed = activeKeyId === id

        return (
          <button
            key={id}
            type="button"
            aria-label={t(definition.labelKey)}
            data-active={isSelectedOperator || undefined}
            data-pressed={isKeyboardPressed || undefined}
            onClick={(event) => {
              handleKeyClick(event, definition.key)
            }}
            className={cn(
              'inline-flex shrink-0 items-center justify-center whitespace-nowrap outline-none select-none',
              'rounded-xl border tabular-nums transition-[transform,background-color,border-color,box-shadow] duration-100',
              'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/65',
              'active:scale-[0.97]',
              colSpan === 2 ? 'col-span-2 h-11 sm:h-12' : 'h-12 sm:h-14',
              TIER_CLASSES[tier],
              isSelectedOperator && 'border-primary/70 ring-2 ring-primary/35',
              isKeyboardPressed && 'scale-[0.97] brightness-95',
            )}
          >
            <span aria-hidden="true" className="inline-flex items-center justify-center">
              {renderKeyFace(id, decimalSeparator)}
            </span>
          </button>
        )
      })}
    </div>
  )
}
