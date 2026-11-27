import { fireEvent, render, renderHook, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { CalculatorKey } from '../domain'
import { useCalculatorKeyboard } from './useCalculatorKeyboard'

function keyDown(target: EventTarget, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('useCalculatorKeyboard', () => {
  it('presses the mapped key and prevents the browser default', () => {
    const press = vi.fn<(key: CalculatorKey) => void>()
    renderHook(() => {
      useCalculatorKeyboard(press)
    })

    const event = keyDown(window, '/')

    expect(press).toHaveBeenCalledExactlyOnceWith({ type: 'binaryOperation', operation: 'divide' })
    expect(event.defaultPrevented).toBe(true)
  })

  it('handles keys pressed on focused elements, e.g. a keypad button', () => {
    const press = vi.fn<(key: CalculatorKey) => void>()
    function Harness() {
      useCalculatorKeyboard(press)
      return <button type="button">7</button>
    }
    render(<Harness />)
    const button = screen.getByRole('button')
    button.focus()

    const event = keyDown(button, 'Enter')

    expect(press).toHaveBeenCalledWith({ type: 'equals' })
    expect(event.defaultPrevented).toBe(true)
  })

  it('leaves unmapped keys and shortcuts alone', () => {
    const press = vi.fn<(key: CalculatorKey) => void>()
    renderHook(() => {
      useCalculatorKeyboard(press)
    })

    const unmapped = keyDown(window, 'a')
    const shortcut = keyDown(window, 'r', { ctrlKey: true })
    const copy = keyDown(window, '0', { ctrlKey: true })

    expect(press).not.toHaveBeenCalled()
    expect([unmapped, shortcut, copy].map((event) => event.defaultPrevented)).toEqual([
      false,
      false,
      false,
    ])
  })

  it('ignores auto-repeat except for backspace', () => {
    const press = vi.fn<(key: CalculatorKey) => void>()
    renderHook(() => {
      useCalculatorKeyboard(press)
    })

    keyDown(window, '=', { repeat: true })
    keyDown(window, 'Backspace', { repeat: true })

    expect(press).toHaveBeenCalledExactlyOnceWith({ type: 'backspace' })
  })

  it.each([
    ['an input', () => document.createElement('input')],
    ['a textarea', () => document.createElement('textarea')],
    ['a select', () => document.createElement('select')],
    [
      'a contenteditable element',
      () => {
        const element = document.createElement('div')
        element.contentEditable = 'true'
        // jsdom does not compute isContentEditable.
        Object.defineProperty(element, 'isContentEditable', { value: true })
        return element
      },
    ],
  ])('ignores typing in %s', (_, create) => {
    const press = vi.fn<(key: CalculatorKey) => void>()
    renderHook(() => {
      useCalculatorKeyboard(press)
    })
    const field = document.body.appendChild(create())

    const event = keyDown(field, '5')

    expect(press).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
    field.remove()
  })

  it('ignores events another handler already handled', () => {
    const press = vi.fn<(key: CalculatorKey) => void>()
    renderHook(() => {
      useCalculatorKeyboard(press)
    })
    const handled = document.body.appendChild(document.createElement('div'))
    handled.addEventListener('keydown', (event) => {
      event.preventDefault()
    })

    keyDown(handled, '5')

    expect(press).not.toHaveBeenCalled()
    handled.remove()
  })

  it('uses the latest press callback without re-subscribing', () => {
    const first = vi.fn<(key: CalculatorKey) => void>()
    const second = vi.fn<(key: CalculatorKey) => void>()
    const addListener = vi.spyOn(window, 'addEventListener')
    const { rerender } = renderHook(
      ({ press }) => {
        useCalculatorKeyboard(press)
      },
      { initialProps: { press: first } },
    )
    rerender({ press: second })

    fireEvent.keyDown(window, { key: '1' })

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith({ type: 'digit', digit: '1' })
    expect(addListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1)
  })

  it('stops listening when disabled or unmounted', () => {
    const press = vi.fn<(key: CalculatorKey) => void>()
    const { rerender, unmount } = renderHook(
      ({ enabled }) => {
        useCalculatorKeyboard(press, { enabled })
      },
      { initialProps: { enabled: false } },
    )

    keyDown(window, '1')
    expect(press).not.toHaveBeenCalled()

    rerender({ enabled: true })
    keyDown(window, '2')
    expect(press).toHaveBeenCalledExactlyOnceWith({ type: 'digit', digit: '2' })

    unmount()
    keyDown(window, '3')
    expect(press).toHaveBeenCalledTimes(1)
  })
})
