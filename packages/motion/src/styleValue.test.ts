// @vitest-environment jsdom
import { createCache, createLazyEngine, createMemorySheet, isLiveValue } from '@umber-style/core'
import { frame, startManualClock, type ManualClock } from './frame'
import { readStyleValueControl, styleValue } from './styleValue'

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  vi.unstubAllGlobals()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** The declarations of the rules of the values of `prefix`, as the browser holds them. */
const readValueRules = (prefix: string, page: Document = document) =>
  [
    ...((page.head.querySelector(`style[data-style="${prefix}-values"]`) as HTMLStyleElement | null)
      ?.sheet?.cssRules ?? []),
  ].map((rule) => rule.cssText.replaceAll(/\s+/g, ''))

describe('the rule of a value', () => {
  it('declares its variable once, changes the declaration in place, and never writes a style attribute', () => {
    const cache = createCache({ prefix: 'sv1' })
    const left = styleValue(10, { unit: 'px', cache })
    const [name] = /--sv1-value-m[0-9a-z]+/.exec(String(left)) ?? []
    expect(readValueRules('sv1')).toEqual([`@layersv1-theme{:root{${name}:10px;}}`])
    left.set(25)
    expect(left.get()).toBe(25)
    // Nothing reads it yet: the rule keeps its first value, and nothing is written on an element.
    expect(readValueRules('sv1')).toEqual([`@layersv1-theme{:root{${name}:10px;}}`])
    // Read by a class on an element the engine cannot see, the rule is brought up to date and kept so.
    cache.css({ left })
    expect(readValueRules('sv1')).toEqual([`@layersv1-theme{:root{${name}:25px;}}`])
    left.set(30)
    expect(readValueRules('sv1')).toEqual([`@layersv1-theme{:root{${name}:30px;}}`])
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
    expect(String(left)).toBe(`var(${name}, 10px)`)
  })

  it('gives each value a variable of its own', () => {
    const cache = createCache({ prefix: 'sv2' })
    const first = styleValue(0, { cache })
    const second = styleValue(0, { cache })
    expect(String(first)).not.toBe(String(second))
    expect(readValueRules('sv2')).toHaveLength(2)
  })

  it('is a live value that goes into a style as a reference, whatever number it holds', () => {
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'sv3', sheet })
    const engine = createLazyEngine({ cache })
    const left = styleValue(0, { unit: 'px', cache: createCache({ prefix: 'sv3b' }) })
    expect(isLiveValue(left)).toBe(true)
    const before = engine.css({ left })
    left.set(40)
    expect(engine.css({ left })).toBe(before)
    expect(sheet.rules.join('')).toContain(`left:${String(left)}`)
    expect(engine.css({ transform: `translateX(${left})` })).not.toBe(before)
    expect(sheet.rules.join('')).toContain(`translateX(${String(left)})`)
  })

  it('takes a percentage as text, reads it back as text and keeps the unit for a number', () => {
    const cache = createCache({ prefix: 'sv4' })
    const left = styleValue('10%', { cache })
    cache.css({ left })
    expect(left.get()).toBe('10%')
    left.set('40%')
    expect(left.get()).toBe('40%')
    left.set(60)
    expect(left.get()).toBe('60%')
    expect(readValueRules('sv4')[0]).toContain(':60%;')
  })

  it('throws for what the live value refuses', () => {
    const cache = createCache({ prefix: 'sv5' })
    expect(() => styleValue(Number.NaN, { cache })).toThrow(TypeError)
    expect(() => styleValue(1, { unit: '1px', cache })).toThrow(TypeError)
    const left = styleValue(1, { cache })
    expect(() => left.set(Number.POSITIVE_INFINITY)).toThrow(TypeError)
    expect(left.get()).toBe(1)
  })

  it('writes nothing for a value set to what it holds', () => {
    const cache = createCache({ prefix: 'sv6' })
    const left = styleValue(3, { cache })
    const listener = vi.fn()
    left.on('change', listener)
    left.set(3)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('a value of text', () => {
  it('holds a colour, a length or a list, declared in its rule and changed in place', () => {
    const cache = createCache({ prefix: 'sv30' })
    const colour = styleValue('#000', { cache })
    cache.css({ color: colour })
    const [name] = /--sv30-value-m[0-9a-z]+/.exec(String(colour)) ?? []
    expect(String(colour)).toBe(`var(${name}, #000)`)
    expect(colour.get()).toBe('#000')
    expect(readValueRules('sv30')).toEqual([`@layersv30-theme{:root{${name}:#000;}}`])
    colour.set('rgb(255, 0, 0)')
    expect(colour.get()).toBe('rgb(255, 0, 0)')
    expect(readValueRules('sv30')).toEqual([`@layersv30-theme{:root{${name}:rgb(255,0,0);}}`])
    expect(styleValue('2rem', { cache }).get()).toBe('2rem')
    expect(styleValue('10px 20px', { cache }).get()).toBe('10px 20px')
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('tells change, has no velocity, and writes nothing for the text it holds', () => {
    const cache = createCache({ prefix: 'sv31' })
    const colour = styleValue('red', { cache })
    const seen: (number | string)[] = []
    colour.on('change', (value) => seen.push(value))
    colour.set('red')
    colour.set('blue')
    colour.jump('green')
    expect(seen).toEqual(['blue', 'green'])
    expect(colour.getVelocity()).toBe(0)
    colour.destroy()
    colour.set('pink')
    expect(colour.get()).toBe('green')
  })

  it('throws for text that is not one declaration value, and for a number, and keeps what it held', () => {
    const cache = createCache({ prefix: 'sv32' })
    expect(() => styleValue('red; color: blue', { cache })).toThrow(TypeError)
    const colour = styleValue('red', { cache })
    expect(() => colour.set('red} a{b:c')).toThrow(TypeError)
    expect(() => colour.set(3 as unknown as string)).toThrow(TypeError)
    expect(colour.get()).toBe('red')
  })

  it('is a percentage, not text, when the text is one', () => {
    const cache = createCache({ prefix: 'sv33' })
    const width = styleValue('10%', { cache })
    expect(() => width.set('10px' as '10%')).toThrow(TypeError)
    expect(styleValue('10px 5%', { cache }).get()).toBe('10px 5%')
  })

  it('goes into a style as a reference, whatever it holds', () => {
    const cache = createCache({ prefix: 'sv34', sheet: createMemorySheet() })
    const engine = createLazyEngine({ cache })
    const colour = styleValue('#000', { cache })
    const before = engine.css({ color: colour })
    colour.set('#fff')
    expect(engine.css({ color: colour })).toBe(before)
  })
})

describe('the cache of a value', () => {
  it('is the one of the engine in the document when none is given', () => {
    // The cache registers itself for its prefix in the document, for good: this is the one test that makes it.
    createCache({ prefix: 'css' })
    const left = styleValue(5)
    expect(String(left)).toMatch(/^var\(--css-value-m[0-9a-z]+, 5\)$/)
    expect(readValueRules('css')).toHaveLength(1)
  })

  it('is a TypeError that says how to pass one, in a browser that has none', () => {
    vi.stubGlobal('document', document.implementation.createHTMLDocument(''))
    expect(() => styleValue(5)).toThrow(/styleValue\(0, \{ cache \}\)/)
    expect(() => styleValue(5)).toThrow(TypeError)
  })

  it('is not looked for when it is given', () => {
    const cache = createCache({ prefix: 'sv7' })
    vi.stubGlobal('document', document.implementation.createHTMLDocument(''))
    expect(() => styleValue(5, { cache })).not.toThrow()
  })

  it('is not needed without a document: the value holds its number and declares nothing', () => {
    vi.stubGlobal('document', undefined)
    const left = styleValue(5, { unit: 'px' })
    left.set(9)
    expect(left.get()).toBe(9)
    expect(String(left)).toMatch(/^var\(--css-value-m[0-9a-z]+, 5px\)$/)
    expect(document).toBeUndefined()
  })

  it('declares nothing for a cache that has no document', () => {
    vi.stubGlobal('document', undefined)
    const cache = createCache({ prefix: 'sv8', sheet: createMemorySheet() })
    const left = styleValue(5, { cache })
    left.set(6)
    expect(left.get()).toBe(6)
    expect(String(left)).toContain('--sv8-value-')
  })
})

describe('the members of a value', () => {
  it('tells its listeners the value on a change, and stops telling the one that was removed', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv9' }) })
    const seen: number[] = []
    const stop = left.on('change', (value) => seen.push(value))
    left.set(1)
    stop()
    left.set(2)
    expect(seen).toEqual([1])
  })

  it('does not tell a listener that another one added during a change until the next change', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv9b' }) })
    const late = vi.fn()
    let isAdded = false
    left.on('change', () => {
      if (isAdded) return
      isAdded = true
      left.on('change', late)
    })
    left.set(1)
    expect(late).not.toHaveBeenCalled()
    left.set(2)
    expect(late).toHaveBeenCalledTimes(1)
  })

  it('has an animation that tells it started, that it completed and that it is running', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv10' }) })
    const log: string[] = []
    left.on('animationStart', () => log.push('start'))
    left.on('animationComplete', () => log.push('complete'))
    const control = readStyleValueControl(left)
    expect(left.isAnimating()).toBe(false)
    control?.complete()
    control?.start(() => log.push('stopped'))
    expect(left.isAnimating()).toBe(true)
    control?.complete()
    expect(left.isAnimating()).toBe(false)
    expect(log).toEqual(['start', 'complete'])
  })

  it('stops the animation it had when a new one starts', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv11' }) })
    const stopped = vi.fn()
    const control = readStyleValueControl(left)
    control?.start(stopped)
    control?.start(() => undefined)
    expect(stopped).toHaveBeenCalledTimes(1)
  })

  it('jumps: sets the value and stops its animation without completing it', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv12' }) })
    const stopped = vi.fn()
    const completed = vi.fn()
    left.on('animationComplete', completed)
    readStyleValueControl(left)?.start(stopped)
    left.jump(50)
    expect(left.get()).toBe(50)
    expect(stopped).toHaveBeenCalledTimes(1)
    expect(left.isAnimating()).toBe(false)
    readStyleValueControl(left)?.complete()
    expect(completed).not.toHaveBeenCalled()
    left.jump(51)
    expect(stopped).toHaveBeenCalledTimes(1)
  })

  it('does not stop the animation when it is set, since an animation sets it', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv13' }) })
    readStyleValueControl(left)?.start(() => undefined)
    left.set(4)
    expect(left.isAnimating()).toBe(true)
  })

  it('has no control for what it did not make', () => {
    expect(readStyleValueControl({})).toBeUndefined()
  })
})

describe('velocity', () => {
  it('is 0 before any change, and for the first change, which has no time before it', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv14' }) })
    expect(left.getVelocity()).toBe(0)
    left.set(10)
    expect(left.getVelocity()).toBe(0)
  })

  it('is the units per second between the frames, and counts the last change of a frame', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv15' }) })
    left.set(10)
    clock.advance(10)
    left.set(11)
    left.set(12)
    // From 10 at 0 ms to 12 at 10 ms.
    expect(left.getVelocity()).toBeCloseTo(200)
    clock.advance(10)
    left.set(-8)
    expect(left.getVelocity()).toBeCloseTo(-2000)
  })

  it('is 0 once the value has not changed for more than 30 ms, and when it was set to what it held', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv16' }) })
    left.set(10)
    clock.advance(10)
    left.set(20)
    clock.advance(30)
    expect(left.getVelocity()).toBeCloseTo(1000)
    clock.advance(1)
    expect(left.getVelocity()).toBe(0)
  })
})

describe('velocity on the frame loop', () => {
  it('is measured on the timestamps of the frames that change the value', () => {
    const left = styleValue(0, { cache: createCache({ prefix: 'sv19' }) })
    frame.update(() => left.set(left.get() + 1), true)
    clock.advance(16)
    clock.advance(20)
    // One unit between two frames 20 ms apart.
    expect(left.getVelocity()).toBeCloseTo(50)
    clock.advance(20)
    expect(left.getVelocity()).toBeCloseTo(50)
  })
})

describe('destroy', () => {
  it('removes the rule and the listeners, stops the animation, and later calls do nothing', () => {
    const left = styleValue(1, { cache: createCache({ prefix: 'sv18' }) })
    const listener = vi.fn()
    const stopped = vi.fn()
    left.on('change', listener)
    readStyleValueControl(left)?.start(stopped)
    left.destroy()
    expect(readValueRules('sv18')).toEqual([])
    expect(stopped).toHaveBeenCalledTimes(1)
    left.set(5)
    left.jump(6)
    expect(left.get()).toBe(1)
    expect(listener).not.toHaveBeenCalled()
    expect(left.on('change', listener)()).toBeUndefined()
    left.destroy()
  })
})

describe('the example of docs/motion.md', () => {
  it('moves a value and renders nothing', () => {
    const cache = createCache({ prefix: 'sv20' })
    // region: style-value
    const x = styleValue(0, { unit: 'px', cache })
    const style = { transform: `translateX(${x})` } // the style never changes
    x.set(120) // changes the declaration of its variable, in place
    const stop = x.on('change', (value) => value)
    x.getVelocity() // units per second
    stop()
    x.destroy() // removes the rule
    // endregion: style-value
    expect(style.transform).toMatch(/^translateX\(var\(--sv20-value-m[0-9a-z]+, 0px\)\)$/)
    expect(x.get()).toBe(120)
    expect(readValueRules('sv20')).toEqual([])
  })
})
