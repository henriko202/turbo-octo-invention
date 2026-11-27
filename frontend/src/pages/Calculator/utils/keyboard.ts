import { DIGITS, type CalculatorKey } from '../domain'

/** The parts of a `KeyboardEvent` the mapping reads (easy to build in tests). */
export type KeyboardEventLike = Pick<
  KeyboardEvent,
  'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'isComposing' | 'getModifierState'
>

/** `KeyboardEvent.key` → calculator key. Shift is irrelevant: `+`, `*`, `^`, `%` need it. */
const KEY_BINDINGS: ReadonlyMap<string, CalculatorKey> = new Map<string, CalculatorKey>([
  ...DIGITS.map((digit) => [digit, { type: 'digit', digit }] as const),
  ['.', { type: 'decimal' }],
  [',', { type: 'decimal' }],
  ['+', { type: 'binaryOperation', operation: 'add' }],
  ['-', { type: 'binaryOperation', operation: 'subtract' }],
  ['*', { type: 'binaryOperation', operation: 'multiply' }],
  ['/', { type: 'binaryOperation', operation: 'divide' }],
  ['^', { type: 'binaryOperation', operation: 'power' }],
  ['%', { type: 'binaryOperation', operation: 'percentage' }],
  ['Enter', { type: 'equals' }],
  ['=', { type: 'equals' }],
  ['Backspace', { type: 'backspace' }],
  ['Escape', { type: 'clear' }],
  ['Delete', { type: 'clear' }],
])

/**
 * Maps a key press to a calculator key, or `null` when the calculator must not handle it:
 * unbound keys, shortcuts (Ctrl/Meta/Alt held, so browser and OS shortcuts keep working), IME
 * composition, and auto-repeat of anything but backspace (holding `√` or `=` must not flood the
 * API; holding backspace deletes like in a text field).
 *
 * AltGr is reported by browsers as Ctrl+Alt; it is allowed because some layouts need it to type
 * `/` or other operators (e.g. Brazilian ABNT2 laptops: AltGr+Q = `/`).
 */
export function keyFromKeyboardEvent(event: KeyboardEventLike): CalculatorKey | null {
  if (event.isComposing) return null
  const isAltGraph = event.getModifierState('AltGraph')
  if (event.metaKey || (!isAltGraph && (event.ctrlKey || event.altKey))) return null

  const key = KEY_BINDINGS.get(event.key)
  if (!key) return null
  if (event.repeat && key.type !== 'backspace') return null
  return key
}
