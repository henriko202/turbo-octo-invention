import { useEffect, useEffectEvent } from 'react'

import type { CalculatorKey } from '../domain'
import { keyFromKeyboardEvent } from '../utils/keyboard'

export interface UseCalculatorKeyboardOptions {
  /** Listen to the keyboard. Default `true`; turn off e.g. while a dialog is open. */
  readonly enabled?: boolean
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}

/**
 * Drives the calculator from the physical keyboard while the component is mounted: `0-9`,
 * `.`/`,`, `+ - * /`, `^` (power), `%` (percentage), `Enter`/`=`, `Backspace`, `Escape`/`Delete`
 * (clear). See `keyFromKeyboardEvent` for what is ignored.
 *
 * Listens on `window`, so it works whatever is focused, except text fields. Handled keys call
 * `preventDefault()`: `Enter` on a focused keypad button must not also click that button, and
 * `/` must not open the browser's quick find.
 */
export function useCalculatorKeyboard(
  press: (key: CalculatorKey) => void,
  { enabled = true }: UseCalculatorKeyboardOptions = {},
): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || isEditableTarget(event.target)) return
    const key = keyFromKeyboardEvent(event)
    if (!key) return
    event.preventDefault()
    press(key)
  })

  useEffect(() => {
    if (!enabled) return
    const listener = (event: KeyboardEvent) => {
      onKeyDown(event)
    }
    window.addEventListener('keydown', listener)
    return () => {
      window.removeEventListener('keydown', listener)
    }
  }, [enabled])
}
