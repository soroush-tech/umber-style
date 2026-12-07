import {
  cancelFrame,
  frame,
  frameData,
  hasFrames,
  MAX_FRAME_DELTA,
  startManualClock,
  time,
  type ManualClock,
} from './frame'

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  vi.unstubAllGlobals()
})

describe('the steps of a frame', () => {
  it('runs read, update and render in that order, whatever order they were scheduled in', () => {
    const log: string[] = []
    frame.render(() => log.push('render'))
    frame.update(() => log.push('update'))
    frame.read(() => log.push('read'))
    clock.advance(16)
    expect(log).toEqual(['read', 'update', 'render'])
  })

  it('runs a function once, and returns it so it can be cancelled', () => {
    const fn = vi.fn()
    expect(frame.update(fn)).toBe(fn)
    clock.advance(16)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith(frameData)
  })

  it('runs a function that was kept alive in every frame until it is cancelled', () => {
    const fn = vi.fn()
    frame.update(fn, true)
    clock.advance(16)
    clock.advance(16)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(3)
    cancelFrame(fn)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('takes a function out of every step with cancelFrame', () => {
    const fn = vi.fn()
    frame.read(fn)
    frame.update(fn, true)
    frame.render(fn)
    cancelFrame(fn)
    clock.advance(16)
    expect(fn).not.toHaveBeenCalled()
  })

  it('lets a function cancel one that has not run yet in the same frame', () => {
    const later = vi.fn()
    frame.read(() => cancelFrame(later))
    frame.render(later)
    clock.advance(16)
    expect(later).not.toHaveBeenCalled()
  })
})

describe('what is asked for while a frame runs', () => {
  it('waits for the next frame', () => {
    const log: string[] = []
    frame.read(() => {
      log.push('read')
      frame.update(() => log.push('update'))
      frame.read(() => log.push('read again'))
    })
    clock.advance(16)
    expect(log).toEqual(['read'])
    clock.advance(16)
    expect(log).toEqual(['read', 'read again', 'update'])
  })

  it('runs in this frame when it is immediate and its step has not finished', () => {
    const log: string[] = []
    frame.read(() => {
      log.push('read')
      frame.read(() => log.push('same step'), false, true)
      frame.render(() => log.push('later step'), false, true)
    })
    clock.advance(16)
    expect(log).toEqual(['read', 'same step', 'later step'])
  })

  it('waits for the next frame when it is immediate but its step is done', () => {
    const fn = vi.fn()
    frame.render(() => frame.read(fn, false, true))
    clock.advance(16)
    expect(fn).not.toHaveBeenCalled()
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('treats immediate outside a frame as the next frame', () => {
    const fn = vi.fn()
    frame.update(fn, false, true)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('does not run an immediate function again when it asks for itself', () => {
    const fn = vi.fn(() => {
      frame.update(fn, false, true)
    })
    frame.update(fn)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('frameData', () => {
  it('has the timestamp of the frame and the milliseconds since the one before', () => {
    const seen: { timestamp: number; delta: number }[] = []
    frame.update((data) => seen.push({ ...data }), true)
    clock.advance(16)
    clock.advance(20)
    expect(seen[1]).toEqual({ timestamp: 36, delta: 20 })
    expect(frameData).toEqual({ timestamp: 36, delta: 20 })
  })

  it('assumes one frame at 60 Hz for the first frame after the loop was idle', () => {
    frame.update(() => undefined)
    clock.advance(500)
    expect(frameData.delta).toBeCloseTo(1000 / 60)
  })

  it('caps the delta, so a tab that was in the background does not jump', () => {
    frame.update(() => undefined, true)
    clock.advance(16)
    clock.advance(5000)
    expect(frameData.delta).toBe(MAX_FRAME_DELTA)
  })

  it('never reports a negative delta', () => {
    frame.update(() => undefined, true)
    clock.advance(16)
    clock.advance(-10)
    expect(frameData.delta).toBe(0)
  })
})

describe('the loop starts and stops with its work', () => {
  it('runs a frame only when something is scheduled, and stops when nothing is kept alive', () => {
    const fn = vi.fn()
    clock.advance(16)
    frame.update(fn)
    clock.advance(16)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
    frame.update(fn)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(2)
    // The delta starts again from the first-frame assumption after an idle loop.
    expect(frameData.delta).toBeCloseTo(1000 / 60)
  })

  it('asks for one frame, however many functions are scheduled', () => {
    const request = vi.fn()
    vi.stubGlobal('requestAnimationFrame', request)
    clock.stop()
    frame.read(() => undefined)
    frame.update(() => undefined)
    frame.render(() => undefined)
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('keeps going after a function throws, and does not stay inside the frame', () => {
    const fn = vi.fn()
    frame.read(() => {
      throw new Error('boom')
    })
    frame.update(fn, true)
    expect(() => clock.advance(16)).toThrow('boom')
    expect(time.now()).toBe(16)
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('time.now', () => {
  it('gives one time to code that runs in one go, and a new one after the microtask queue clears', async () => {
    clock.advance(10)
    expect(time.now()).toBe(10)
    expect(time.now()).toBe(10)
    await Promise.resolve()
    expect(time.now()).toBe(10)
  })

  it('is the timestamp of the frame while a frame runs', () => {
    let inside = -1
    expect(time.now()).toBe(0)
    frame.update(() => {
      inside = time.now()
    })
    clock.advance(25)
    expect(inside).toBe(25)
    expect(time.now()).toBe(25)
  })

  it('reads the clock again when the manual clock moves', () => {
    expect(time.now()).toBe(0)
    clock.advance(7)
    expect(time.now()).toBe(7)
  })
})

describe('the page and the server', () => {
  it('asks the page for its frames and its time when no manual clock is on', async () => {
    clock.stop()
    const queue: ((timestamp: number) => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: (timestamp: number) => void) => {
      queue.push(callback)
    })
    const fn = vi.fn()
    frame.update(fn)
    expect(queue).toHaveLength(1)
    queue[0]?.(100)
    expect(fn).toHaveBeenCalledTimes(1)
    await Promise.resolve()
    expect(time.now()).toBeGreaterThan(0)
  })

  it('does nothing where there is no requestAnimationFrame, and throws nothing', () => {
    expect(hasFrames()).toBe(true)
    clock.stop()
    expect(hasFrames()).toBe(false)
    const fn = vi.fn()
    expect(frame.update(fn, true)).toBe(fn)
    expect(() => cancelFrame(fn)).not.toThrow()
    expect(fn).not.toHaveBeenCalled()
    expect(typeof time.now()).toBe('number')
  })

  it('does not ask for a frame after the page lost requestAnimationFrame inside a frame', () => {
    clock.stop()
    const queue: ((timestamp: number) => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: (timestamp: number) => void) => {
      queue.push(callback)
    })
    frame.update(() => vi.unstubAllGlobals(), true)
    queue[0]?.(1)
    expect(queue).toHaveLength(1)
  })

  it('ignores a frame that was asked for before a manual clock took over', () => {
    clock.stop()
    const queue: ((timestamp: number) => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: (timestamp: number) => void) => {
      queue.push(callback)
    })
    const fn = vi.fn()
    frame.update(fn)
    clock = startManualClock()
    queue[0]?.(50)
    expect(fn).not.toHaveBeenCalled()
  })
})

describe('the example of docs/motion.md', () => {
  it('reads, then updates, then renders, once per frame', () => {
    const seen: number[] = []
    // region: frame
    let width = 0
    frame.read(() => {
      width = 200 // measure here, before anything is written
    })
    const tick = frame.update(({ delta }) => {
      seen.push(delta)
    }, true) // true: every frame, until it is cancelled
    frame.render(() => {
      seen.push(width) // write here, after every read
    })
    cancelFrame(tick)
    // endregion: frame
    clock.advance(16)
    expect(seen).toEqual([200])
  })
})
