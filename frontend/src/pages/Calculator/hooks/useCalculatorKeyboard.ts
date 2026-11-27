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

/** Controls the browser already activates on `Enter`. */
const ENTER_ACTIVATED_SELECTOR = 'button, a[href], summary, [role="button"], [role="link"]'

function isActivatedByEnter(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(ENTER_ACTIVATED_SELECTOR) !== null
}

/**
 * Drives the calculator from the physical keyboard while the component is mounted: `0-9`,
 * `.`/`,`, `+ - * /`, `^` (power), `%` (percentage), `Enter`/`=`, `Backspace`, `Escape`/`Delete`
 * (clear). See `keyFromKeyboardEvent` for what is ignored.
 *
 * Listens on `window`, so it works whatever is focused, with two exceptions: typing in a text
 * field, and `Enter` on a focused button or link. There `Enter` keeps its native meaning (activate
 * that control), so a keyboard user who tabs to a key gets that key and no control elsewhere on
 * the page has to defend itself against this listener. `=` always means equals.
 *
 * Handled keys call `preventDefault()`, e.g. `/` must not open the browser's quick find.
 */
export function useCalculatorKeyboard(
  press: (key: CalculatorKey) => void,
  { enabled = true }: UseCalculatorKeyboardOptions = {},
): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || isEditableTarget(event.target)) return
    if (event.key === 'Enter' && isActivatedByEnter(event.target)) return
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
