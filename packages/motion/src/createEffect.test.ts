// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { createEffect } from './createEffect'
import { startManualClock, type ManualClock } from './frame'
import { scope } from './scope'
import { styleValue } from './styleValue'
import { transformValue } from './derivedValue'

let clock: ManualClock
let count = 0

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

const nextCache = () => createCache({ prefix: `ce${++count}` })

describe('createEffect', () => {
  it('writes every key once in the next frame, plain values too', () => {
    const write = vi.fn()
    const effect = createEffect<object>(write)
    const target = {}
    effect(target, { a: 1, b: 'text', c: styleValue(3, { cache: nextCache() }) })
    expect(write).not.toHaveBeenCalled()
    clock.advance(16)
    expect(write.mock.calls).toEqual([
      [target, 'a', 1],
      [target, 'b', 'text'],
      [target, 'c', 3],
    ])
    clock.advance(16)
    expect(write).toHaveBeenCalledTimes(3)
  })

  it('writes a changed key once per frame however many times it changed, and only that key', () => {
    const write = vi.fn()
    const value = styleValue(0, { cache: nextCache() })
    createEffect<object>(write)({}, { fixed: 'x', moving: value })
    clock.advance(16)
    write.mockClear()
    value.set(1)
    value.set(2)
    value.set(3)
    clock.advance(16)
    expect(write.mock.calls.map(([, key, written]) => [key, written])).toEqual([['moving', 3]])
    clock.advance(16)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('writes in the frame of a change made by the update step of that frame', () => {
    const write = vi.fn()
    const source = styleValue(0, { cache: nextCache() })
    const doubled = transformValue(() => source.get() * 2, { cache: nextCache() })
    createEffect<object>(write)({}, { doubled })
    clock.advance(16)
    write.mockClear()
    source.set(4)
    clock.advance(16)
    expect(write).toHaveBeenCalledWith(expect.anything(), 'doubled', 8)
  })

  it('stops listening and cancels a write that waits when cleaned up, twice or not', () => {
    const write = vi.fn()
    const value = styleValue(0, { cache: nextCache() })
    const stop = createEffect<object>(write)({}, { value })
    clock.advance(16)
    write.mockClear()
    value.set(1)
    stop()
    stop()
    value.set(2)
    clock.advance(16)
    expect(write).not.toHaveBeenCalled()
  })

  it('stops with the scope it was made in', () => {
    const write = vi.fn()
    const stop = scope(() => {
      createEffect<object>(write)({}, { a: 1 })
    })
    stop()
    clock.advance(16)
    expect(write).not.toHaveBeenCalled()
  })

  it('cleans up with nothing waiting', () => {
    const stop = createEffect<object>(vi.fn())({}, {})
    clock.advance(16)
    expect(() => stop()).not.toThrow()
  })
})
