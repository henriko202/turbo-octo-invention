import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { getDecimalSeparator } from '@/lib/utils/number'

import { CalculatorDisplay } from '../components/CalculatorDisplay'
import { CalculatorKeypad } from '../components/CalculatorKeypad'
import {
  CALCULATOR_ERROR_TRANSLATION_KEYS,
  getCalculatorKeyId,
  type CalculatorKey,
  type CalculatorKeyId,
} from '../domain'
import { useCalculator } from '../hooks/useCalculator'
import { useCalculatorFormat } from '../hooks/useCalculatorFormat'
import { useCalculatorKeyboard } from '../hooks/useCalculatorKeyboard'
import { describeExpression } from '../utils/expression'

const KEYBOARD_FLASH_MS = 130

export default function CalculatorPage() {
  const { t } = useTranslation(['calculator', 'common'])
  const { display, expression, errorCode, isPending, press } = useCalculator()
  const { locale, formatDisplay, formatValue } = useCalculatorFormat()
  const [activeKeyId, setActiveKeyId] = useState<CalculatorKeyId | null>(null)
  const flashTimerRef = useRef<number | null>(null)

  const handleKeyboardPress = useCallback(
    (key: CalculatorKey) => {
      press(key)
      setActiveKeyId(getCalculatorKeyId(key))
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current)
      }
      flashTimerRef.current = window.setTimeout(() => {
        setActiveKeyId(null)
        flashTimerRef.current = null
      }, KEYBOARD_FLASH_MS)
    },
    [press],
  )

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current)
      }
    }
  }, [])

  useCalculatorKeyboard(handleKeyboardPress)

  const describedExpression = expression && describeExpression(expression, formatValue)
  const expressionText = describedExpression
    ? `${t(describedExpression.key, describedExpression.values)}${expression.status === 'completed' ? ' =' : ''}`
    : null
  const errorMessage = errorCode ? t(CALCULATOR_ERROR_TRANSLATION_KEYS[errorCode]) : null
  const activeOperation = expression?.status === 'incomplete' ? expression.operation : null

  return (
    <section aria-labelledby="calculator-title" className="w-full max-w-[23.5rem]">
      <h1 id="calculator-title" className="sr-only">
        {t('calculator:title')}
      </h1>

      <div className="rounded-3xl border border-border/80 bg-card p-3.5 shadow-[0_14px_38px_-18px_rgb(0_0_0/0.18)] sm:p-5">
        <CalculatorDisplay
          value={formatDisplay(display)}
          expressionText={expressionText}
          isCompleted={expression?.status === 'completed'}
          errorMessage={errorMessage}
          isPending={isPending}
        />

        <CalculatorKeypad
          decimalSeparator={getDecimalSeparator(locale)}
          activeOperation={activeOperation}
          activeKeyId={activeKeyId}
          onPress={press}
        />
      </div>
    </section>
  )
}
