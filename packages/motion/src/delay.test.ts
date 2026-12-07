// @vitest-environment jsdom
import { delay } from './delay'
import { startManualClock, type ManualClock } from './frame'
import { scope } from './scope'

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
})

describe('delay', () => {
  it('runs once, in the first frame at least that long after the call', () => {
    const fn = vi.fn()
    delay(fn, 50)
    clock.advance(16)
    clock.advance(16)
    expect(fn).not.toHaveBeenCalled()
    clock.advance(16)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
    clock.advance(100)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('does not run when cancelled, or when its scope ends', () => {
    const cancelled = vi.fn()
    const scoped = vi.fn()
    delay(cancelled, 30)()
    const stop = scope(() => {
      delay(scoped, 30)
    })
    stop()
    clock.advance(100)
    expect(cancelled).not.toHaveBeenCalled()
    expect(scoped).not.toHaveBeenCalled()
  })
})
