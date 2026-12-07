// @vitest-environment jsdom
import { createCache, createMemorySheet } from '@umber-style/core'
import { startManualClock, type ManualClock } from './frame'
import { pointerValue } from './pointerValue'

let clock: ManualClock
let count = 0
const nextCache = () => createCache({ prefix: `pv${++count}`, sheet: createMemorySheet() })

beforeEach(() => {
  clock = startManualClock()
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 500 })
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

/** Moves the pointer: an event with the coordinates a pointer event has. */
function move(clientX: number, clientY: number): void {
  window.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY }))
}

/** An element whose box is `rect`, as a browser would measure it. */
function createBox(left: number, top: number, width: number, height: number): HTMLElement {
  const element = document.createElement('div')
  element.getBoundingClientRect = () => ({ left, top, width, height }) as DOMRect
  return element
}

describe('pointerValue', () => {
  it('starts in the middle, and follows the pointer across the window, one write a frame', () => {
    const value = pointerValue({ cache: nextCache() })
    const changes: number[] = []
    value.on('change', (next) => changes.push(next))
    expect(value.get()).toBe(0.5)
    move(100, 0)
    move(250, 0)
    expect(value.get()).toBe(0.5)
    clock.advance(16)
    expect(value.get()).toBe(0.25)
    expect(changes).toEqual([0.25])
    move(900, 0)
    clock.advance(16)
    expect(value.get()).toBe(0.9)
  })

  it('follows the other axis against the height', () => {
    const value = pointerValue({ axis: 'y', cache: nextCache() })
    move(0, 125)
    clock.advance(16)
    expect(value.get()).toBe(0.25)
  })

  it('measures within the box of an element, and holds the ends outside it', () => {
    const element = createBox(100, 40, 200, 80)
    const across = pointerValue({ element, cache: nextCache() })
    const down = pointerValue({ element, axis: 'y', cache: nextCache() })
    move(150, 60)
    clock.advance(16)
    expect(across.get()).toBe(0.25)
    expect(down.get()).toBe(0.25)
    move(-50, 500)
    clock.advance(16)
    expect(across.get()).toBe(0)
    expect(down.get()).toBe(1)
    move(900, 0)
    clock.advance(16)
    expect(across.get()).toBe(1)
    expect(down.get()).toBe(0)
  })

  it('stays in the middle when the box has no size', () => {
    const value = pointerValue({ element: createBox(0, 0, 0, 0), cache: nextCache() })
    value.set(0.9)
    move(50, 50)
    clock.advance(16)
    expect(value.get()).toBe(0.5)
  })

  it('listens no more after destroy, and drops what was waiting', () => {
    const value = pointerValue({ cache: nextCache() })
    move(500, 0)
    value.destroy()
    clock.advance(16)
    expect(value.get()).toBe(0.5)
    move(100, 0)
    clock.advance(16)
    expect(value.get()).toBe(0.5)
  })
})
