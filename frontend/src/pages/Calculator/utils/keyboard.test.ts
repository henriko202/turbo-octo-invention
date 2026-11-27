import { describe, expect, it } from 'vitest'

import type { CalculatorKey } from '../domain'
import { keyFromKeyboardEvent, type KeyboardEventLike } from './keyboard'

function keyEvent(
  key: string,
  init: Partial<Omit<KeyboardEventLike, 'getModifierState'>> & { altGraph?: boolean } = {},
): KeyboardEventLike {
  const { altGraph = false, ...rest } = init
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    repeat: false,
    isComposing: false,
    getModifierState: (modifier: string) => modifier === 'AltGraph' && altGraph,
    ...rest,
  }
}

describe('keyFromKeyboardEvent', () => {
  it.each<[string, CalculatorKey]>([
    ['0', { type: 'digit', digit: '0' }],
    ['9', { type: 'digit', digit: '9' }],
    ['.', { type: 'decimal' }],
    [',', { type: 'decimal' }],
    ['+', { type: 'binaryOperation', operation: 'add' }],
    ['-', { type: 'binaryOperation', operation: 'subtract' }],
    ['*', { type: 'binaryOperation', operation: 'multiply' }],
    ['/', { type: 'binaryOperation', operation: 'divide' }],
    ['^', { type: 'binaryOperation', operation: 'power' }],
    ['%', { type: 'percentage' }],
    ['Enter', { type: 'equals' }],
    ['=', { type: 'equals' }],
    ['Backspace', { type: 'backspace' }],
    ['Escape', { type: 'clear' }],
    ['Delete', { type: 'clear' }],
  ])('maps %j', (key, expected) => {
    expect(keyFromKeyboardEvent(keyEvent(key))).toEqual(expected)
  })

  it.each(['a', 'r', 'Tab', ' ', 'ArrowUp', 'F5', 'Shift', 'Dead'])('ignores %j', (key) => {
    expect(keyFromKeyboardEvent(keyEvent(key))).toBeNull()
  })

  it('ignores shortcuts so the browser keeps them', () => {
    expect(keyFromKeyboardEvent(keyEvent('0', { ctrlKey: true }))).toBeNull()
    expect(keyFromKeyboardEvent(keyEvent('+', { metaKey: true }))).toBeNull()
    expect(keyFromKeyboardEvent(keyEvent('-', { altKey: true }))).toBeNull()
  })

  it('allows AltGr (reported as Ctrl+Alt) to type operators', () => {
    expect(
      keyFromKeyboardEvent(keyEvent('/', { ctrlKey: true, altKey: true, altGraph: true })),
    ).toEqual({ type: 'binaryOperation', operation: 'divide' })
    expect(
      keyFromKeyboardEvent(keyEvent('/', { metaKey: true, altKey: true, altGraph: true })),
    ).toBeNull()
  })

  it('ignores IME composition', () => {
    expect(keyFromKeyboardEvent(keyEvent('1', { isComposing: true }))).toBeNull()
  })

  it('ignores auto-repeat except for backspace', () => {
    expect(keyFromKeyboardEvent(keyEvent('Enter', { repeat: true }))).toBeNull()
    expect(keyFromKeyboardEvent(keyEvent('5', { repeat: true }))).toBeNull()
    // `%` sends a request, like `=`.
    expect(keyFromKeyboardEvent(keyEvent('%', { repeat: true }))).toBeNull()
    expect(keyFromKeyboardEvent(keyEvent('Backspace', { repeat: true }))).toEqual({
      type: 'backspace',
    })
  })
})
