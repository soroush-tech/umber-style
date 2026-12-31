// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { mapValue, transformValue } from './derivedValue'
import { startManualClock, type ManualClock } from './frame'
import { styleValue } from './styleValue'

let clock: ManualClock
let count = 0
const nextCache = () => createCache({ prefix: `dv${++count}` })

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

describe('transformValue', () => {
  it('holds what compute returns, and works it out again once per frame after an input changes', () => {
    const cache = nextCache()
    const width = styleValue(10, { cache })
    const height = styleValue(5, { cache })
    const compute = vi.fn(() => width.get() * height.get())
    const area = transformValue(compute, { cache })
    expect(area.get()).toBe(50)
    expect(compute).toHaveBeenCalledTimes(1)
    width.set(20)
    height.set(10)
    width.set(30)
    expect(area.get()).toBe(50)
    clock.advance(16)
    expect(area.get()).toBe(300)
    expect(compute).toHaveBeenCalledTimes(2)
    clock.advance(16)
    expect(compute).toHaveBeenCalledTimes(2)
  })

  it('writes its own rule with the unit it was given and never a style attribute', () => {
    const cache = nextCache()
    const half = styleValue(10, { cache })
    const doubled = transformValue(() => half.get() * 2, { unit: 'px', cache })
    expect(String(doubled)).toMatch(/, 20px\)$/)
    half.set(15)
    clock.advance(16)
    expect(doubled.get()).toBe(30)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('follows the values of the branch it takes and lets go of the others', () => {
    const cache = nextCache()
    const isFirst = styleValue(1, { cache })
    const first = styleValue(1, { cache })
    const second = styleValue(2, { cache })
    const compute = vi.fn(() => (isFirst.get() === 1 ? first.get() : second.get()))
    const picked = transformValue(compute, { cache })
    second.set(3)
    clock.advance(16)
    expect(compute).toHaveBeenCalledTimes(1)
    isFirst.set(0)
    clock.advance(16)
    expect(picked.get()).toBe(3)
    first.set(9)
    clock.advance(16)
    expect(compute).toHaveBeenCalledTimes(2)
    second.set(4)
    clock.advance(16)
    expect(picked.get()).toBe(4)
  })

  it('works out in the frame of a change made by a function of the update step', () => {
    const cache = nextCache()
    const source = styleValue(0, { cache })
    const middle = transformValue(() => source.get() + 1, { cache })
    const last = transformValue(() => middle.get() + 1, { cache })
    source.set(10)
    clock.advance(16)
    expect(last.get()).toBe(12)
  })

  it('reads a percentage as the text it is', () => {
    const cache = nextCache()
    const percent = styleValue('10%', { cache })
    const number = transformValue(() => Number.parseFloat(percent.get()), { cache })
    percent.set('40%')
    clock.advance(16)
    expect(number.get()).toBe(40)
  })

  it('does not count what a computation inside it reads', () => {
    const cache = nextCache()
    const outer = styleValue(1, { cache })
    const inner = styleValue(1, { cache })
    const compute = vi.fn(() => {
      const inside = transformValue(() => inner.get(), { cache })
      const read = inside.get()
      inside.destroy()
      return outer.get() + read
    })
    const sum = transformValue(compute, { cache })
    expect(sum.get()).toBe(2)
    inner.set(5)
    clock.advance(16)
    expect(compute).toHaveBeenCalledTimes(1)
    outer.set(2)
    clock.advance(16)
    expect(sum.get()).toBe(7)
  })

  it('stops listening and working out after destroy', () => {
    const cache = nextCache()
    const source = styleValue(1, { cache })
    const compute = vi.fn(() => source.get())
    const copy = transformValue(compute, { cache })
    source.set(2)
    copy.destroy()
    clock.advance(16)
    expect(compute).toHaveBeenCalledTimes(1)
    source.set(3)
    clock.advance(16)
    expect(copy.get()).toBe(1)
    expect(compute).toHaveBeenCalledTimes(1)
    copy.destroy()
  })

  it('keeps destroy safe when nothing was waiting', () => {
    const cache = nextCache()
    const source = styleValue(1, { cache })
    transformValue(() => source.get(), { cache }).destroy()
  })
})

describe('transformValue of text', () => {
  it('holds the text that compute returns and works it out again after an input changes', () => {
    const cache = nextCache()
    const across = styleValue(10, { cache })
    const down = styleValue(20, { cache })
    const offset = transformValue(() => `${across.get()}px ${down.get()}px`, { cache })
    expect(offset.get()).toBe('10px 20px')
    across.set(30)
    clock.advance(16)
    expect(offset.get()).toBe('30px 20px')
    expect(offset.getVelocity()).toBe(0)
    offset.destroy()
  })

  it('reads a value of text, and listens to it', () => {
    const cache = nextCache()
    const base = styleValue('#000', { cache })
    const copy = transformValue(() => base.get() as string, { cache })
    base.set('#fff')
    clock.advance(16)
    expect(copy.get()).toBe('#fff')
  })

  it('is a TypeError when a later result is of the other kind, in the frame that works it out', () => {
    const cache = nextCache()
    const flag = styleValue(0, { cache })
    const toText = transformValue(() => (flag.get() === 0 ? 1 : ('red' as unknown as number)), {
      cache,
    })
    const toNumber = transformValue(() => (flag.get() === 0 ? 'red' : (1 as unknown as string)), {
      cache,
    })
    flag.set(1)
    expect(() => clock.advance(16)).toThrow(TypeError)
    expect([toText.get(), toNumber.get()]).toEqual([1, 'red'])
  })
})

describe('mapValue', () => {
  it('maps a value through the ranges, clamped by default', () => {
    const cache = nextCache()
    const scroll = styleValue(0, { cache })
    const opacity = mapValue(scroll, [0, 100], [1, 0], { cache })
    expect(opacity.get()).toBe(1)
    scroll.set(25)
    clock.advance(16)
    expect(opacity.get()).toBe(0.75)
    scroll.set(500)
    clock.advance(16)
    expect(opacity.get()).toBe(0)
  })

  it('extrapolates when clamp is false, eases, takes a unit and reads a percentage', () => {
    const cache = nextCache()
    const progress = styleValue('0%', { cache })
    const moved = mapValue(progress, [0, 100], [0, 200], { clamp: false, unit: 'px', cache })
    progress.set('150%')
    clock.advance(16)
    expect(moved.get()).toBe(300)
    expect(String(moved)).toMatch(/, 0px\)$/)
    const eased = mapValue(styleValue(50, { cache }), [0, 100], [0, 100], {
      ease: (t) => t * t,
      cache,
    })
    expect(eased.get()).toBe(25)
  })

  it('maps to text: colours mix, lengths keep their unit', () => {
    const cache = nextCache()
    const scroll = styleValue(0, { cache })
    const colour = mapValue(scroll, [0, 100], ['#000', '#fff'], { cache })
    const length = mapValue(scroll, [0, 100], ['0rem', '4rem'], { cache, ease: (t) => t })
    expect([colour.get(), length.get()]).toEqual(['rgb(0, 0, 0)', '0rem'])
    scroll.set(100)
    clock.advance(16)
    expect([colour.get(), length.get()]).toEqual(['rgb(255, 255, 255)', '4rem'])
    scroll.set(50)
    clock.advance(16)
    expect(length.get()).toBe('2rem')
    expect(colour.get()).toBe('rgb(99, 99, 99)')
    expect(() => mapValue(scroll, [0, 100], ['1px', '2rem'], { cache })).toThrow(TypeError)
  })

  it('throws a RangeError for ranges that do not pair up', () => {
    const cache = nextCache()
    expect(() => mapValue(styleValue(0, { cache }), [0, 1, 2], [0, 1], { cache })).toThrow(
      RangeError
    )
  })
})

describe('the example of transformValue.docs.md', () => {
  it('works a value out of others, and maps one onto a range', () => {
    const cache = nextCache()
    // region: derived-value
    const scroll = styleValue(0, { cache })
    const width = styleValue(200, { cache })
    const half = transformValue(() => (scroll.get() + width.get()) / 2, { unit: 'px', cache })
    const opacity = mapValue(scroll, [0, 300], [1, 0], { cache }) // clamped to 0..1 by default
    scroll.set(150) // half and opacity are worked out once, in the next frame
    half.destroy() // also stops listening to scroll and width
    // endregion: derived-value
    clock.advance(16)
    expect(opacity.get()).toBe(0.5)
    expect(half.get()).toBe(100)
  })

  it('maps a value onto colours and works out text', () => {
    const cache = nextCache()
    const scroll = styleValue(0, { cache })
    const across = styleValue(10, { cache })
    // region: text-value
    const tint = mapValue(scroll, [0, 300], ['#000', '#fff'], { cache }) // a colour, mixed in Oklab
    const gap = transformValue(() => `${across.get()}px ${scroll.get()}px`, { cache })
    const line = styleValue('2rem', { cache }) // text is a value too: set('3rem')
    // endregion: text-value
    scroll.set(300)
    clock.advance(16)
    expect(tint.get()).toBe('rgb(255, 255, 255)')
    expect(gap.get()).toBe('10px 300px')
    expect(line.get()).toBe('2rem')
  })
})
