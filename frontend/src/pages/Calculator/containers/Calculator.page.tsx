import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

import { CALCULATOR_ERROR_TRANSLATION_KEYS, CALCULATOR_KEYS } from '../domain'
import { useCalculator } from '../hooks/useCalculator'
import { useCalculatorFormat } from '../hooks/useCalculatorFormat'
import { useCalculatorKeyboard } from '../hooks/useCalculatorKeyboard'
import { describeExpression } from '../utils/expression'

/**
 * PLACEHOLDER UI: deliberately bare, only proves the stack end to end. To be replaced by the real
 * design; the logic it consumes (`useCalculator`, formatters, key constants) is the contract.
 */
export default function CalculatorPage() {
  const { t } = useTranslation(['calculator', 'common'])
  const { display, expression, errorCode, isPending, press } = useCalculator()
  const { formatDisplay, formatValue } = useCalculatorFormat()
  useCalculatorKeyboard(press)

  const expressionText = expression && describeExpression(expression, formatValue)

  return (
    <section aria-labelledby="calculator-title">
      <h1 id="calculator-title">{t('calculator:title')}</h1>

      <p aria-label={t('calculator:display.expressionLabel')}>
        {expressionText && t(expressionText.key, expressionText.values)}
        {expression?.status === 'completed' && ' ='}
      </p>
      <output aria-label={t('calculator:display.label')} aria-busy={isPending}>
        {formatDisplay(display)}
      </output>
      {isPending && <p>{t('calculator:display.pending')}</p>}
      {errorCode && <p role="alert">{t(CALCULATOR_ERROR_TRANSLATION_KEYS[errorCode])}</p>}

      <div role="group" aria-label={t('calculator:keypad.label')}>
        {CALCULATOR_KEYS.map(({ id, key, labelKey }) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            onClick={() => {
              press(key)
            }}
          >
            {t(labelKey)}
          </Button>
        ))}
      </div>
    </section>
  )
}
