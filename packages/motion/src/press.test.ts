// @vitest-environment jsdom
import { startManualClock, type ManualClock } from './frame'
import { PRESS_INTERVAL, press } from './press'
import { scope } from './scope'

let clock: ManualClock
let element: HTMLElement

beforeEach(() => {
  clock = startManualClock()
  element = document.createElement('button')
  document.body.appendChild(element)
  element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 50)
})

afterEach(() => {
  clock.stop()
  document.body.innerHTML = ''
})

/** A pointer event of `type`; `target` is where it is sent, the window by default for the end of a press. */
function pointer(type: string, init: PointerEventInit = {}, target: EventTarget = window): void {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, ...init })
  )
}

const down = (init: PointerEventInit = {}) => pointer('pointerdown', init, element)

function key(type: string, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent(type, { bubbles: true, ...init })
  element.dispatchEvent(event)
  return event
}

describe('press with a pointer', () => {
  it('starts on pointer down and ends on pointer up inside, not cancelled', () => {
    const end = vi.fn()
    const start = vi.fn(() => end)
    press(element, start)
    down({ clientX: 10, clientY: 10 })
    expect(start).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledWith(element, expect.any(PointerEvent))
    expect(end).not.toHaveBeenCalled()
    pointer('pointerup', { clientX: 20, clientY: 20 })
    expect(end).toHaveBeenCalledWith(element, expect.any(PointerEvent), { isCancelled: false })
    pointer('pointerup', { clientX: 20, clientY: 20 })
    expect(end).toHaveBeenCalledTimes(1)
  })

  it('ends cancelled when released outside, on any side, or when the browser cancels it', () => {
    const end = vi.fn()
    press(element, () => end)
    const cancelled = () => end.mock.calls.map(([, , info]) => info.isCancelled)
    for (const [clientX, clientY] of [
      [-1, 10],
      [101, 10],
      [10, -1],
      [10, 51],
    ]) {
      down({ clientX: 10, clientY: 10 })
      pointer('pointerup', { clientX, clientY })
    }
    down({ clientX: 10, clientY: 10 })
    pointer('pointercancel', { clientX: 10, clientY: 10 })
    expect(cancelled()).toEqual([true, true, true, true, true])
  })

  it('takes a start that returns nothing', () => {
    const start = vi.fn()
    press(element, start)
    down()
    pointer('pointerup')
    down()
    expect(start).toHaveBeenCalledTimes(2)
  })

  it('ignores other buttons, secondary pointers, another pointer ending, and a second press at once', () => {
    const end = vi.fn()
    const start = vi.fn(() => end)
    press(element, start)
    down({ button: 2 })
    down({ isPrimary: false })
    expect(start).not.toHaveBeenCalled()
    down({ pointerId: 1 })
    down({ pointerId: 1 })
    expect(start).toHaveBeenCalledTimes(1)
    pointer('pointerup', { pointerId: 2 })
    expect(end).not.toHaveBeenCalled()
    pointer('pointerup', { pointerId: 1 })
    expect(end).toHaveBeenCalledTimes(1)
  })
})

describe('press with the keyboard', () => {
  it('starts on Enter or Space and ends on that key going up, not cancelled', () => {
    const end = vi.fn()
    const start = vi.fn(() => end)
    press(element, start)
    for (const keyName of ['Enter', ' ']) {
      const down = key('keydown', { key: keyName })
      expect(start).toHaveBeenLastCalledWith(element, down)
      key('keydown', { key: keyName, repeat: true })
      key('keyup', { key: 'a' })
      expect(end).not.toHaveBeenCalled()
      key('keyup', { key: keyName })
      expect(end).toHaveBeenLastCalledWith(element, expect.any(KeyboardEvent), {
        isCancelled: false,
      })
      end.mockClear()
    }
    expect(start).toHaveBeenCalledTimes(2)
  })

  it('ignores other keys and keys pressed in a child', () => {
    const start = vi.fn()
    press(element, start)
    key('keydown', { key: 'a' })
    const child = document.createElement('input')
    element.appendChild(child)
    child.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(start).not.toHaveBeenCalled()
  })

  it('ends cancelled when the element loses focus', () => {
    const end = vi.fn()
    press(element, () => end)
    const started = key('keydown', { key: 'Enter' })
    element.dispatchEvent(new FocusEvent('blur'))
    expect(end).toHaveBeenCalledWith(element, started, { isCancelled: true })
    key('keyup', { key: 'Enter' })
    expect(end).toHaveBeenCalledTimes(1)
  })
})

describe('hold', () => {
  it('starts only after the hold, and ends after it', () => {
    const end = vi.fn()
    const start = vi.fn(() => end)
    press(element, start, { hold: 500 })
    down()
    clock.advance(400)
    expect(start).not.toHaveBeenCalled()
    clock.advance(116)
    expect(start).toHaveBeenCalledTimes(1)
    pointer('pointerup')
    expect(end).toHaveBeenCalledWith(element, expect.any(PointerEvent), { isCancelled: false })
  })

  it('calls nothing for a press released before the hold', () => {
    const end = vi.fn()
    const start = vi.fn(() => end)
    press(element, start, { hold: 500 })
    down()
    clock.advance(100)
    pointer('pointerup')
    clock.advance(1000)
    expect(start).not.toHaveBeenCalled()
    expect(end).not.toHaveBeenCalled()
  })
})

describe('count', () => {
  it('starts on the last press of a double press, each within the interval of the one before', () => {
    const start = vi.fn()
    press(element, start, { count: 2 })
    down()
    pointer('pointerup')
    expect(start).not.toHaveBeenCalled()
    clock.advance(PRESS_INTERVAL)
    down()
    expect(start).toHaveBeenCalledTimes(1)
    pointer('pointerup')
    // The count starts over after a double press.
    clock.advance(10)
    down()
    pointer('pointerup')
    expect(start).toHaveBeenCalledTimes(1)
  })

  it('starts over when a press comes too late, and counts a triple press', () => {
    const start = vi.fn()
    press(element, start, { count: 3 })
    down()
    pointer('pointerup')
    clock.advance(PRESS_INTERVAL + 1)
    down()
    pointer('pointerup')
    clock.advance(100)
    down()
    pointer('pointerup')
    expect(start).not.toHaveBeenCalled()
    clock.advance(100)
    down()
    expect(start).toHaveBeenCalledTimes(1)
  })
})

describe('cleanup and options', () => {
  it('stops listening, cancels a hold and a press in progress, and does not call the end', () => {
    const end = vi.fn()
    const start = vi.fn(() => end)
    const stop = press(element, start, { hold: 100 })
    down()
    stop()
    clock.advance(500)
    pointer('pointerup')
    down()
    key('keydown', { key: 'Enter' })
    expect(start).not.toHaveBeenCalled()
    expect(end).not.toHaveBeenCalled()
  })

  it('stops with its scope, and a cleanup with nothing in progress', () => {
    const start = vi.fn()
    scope(() => {
      press(element, start)
    })()
    press(element, start)()
    down()
    expect(start).not.toHaveBeenCalled()
  })

  it('refuses a hold and a count that make no sense', () => {
    for (const hold of [-1, Number.NaN]) {
      expect(() => press(element, vi.fn(), { hold })).toThrow(RangeError)
    }
    for (const count of [0, 1.5, Number.NaN]) {
      expect(() => press(element, vi.fn(), { count })).toThrow(RangeError)
    }
  })
})

describe('the types of press', () => {
  it('give the functions the type of the element', () => {
    const card = document.createElement('div')
    press(card, (element) => {
      expectTypeOf(element).toEqualTypeOf<HTMLDivElement>()
      return (released) => expectTypeOf(released).toEqualTypeOf<HTMLDivElement>()
    })()
  })
})
