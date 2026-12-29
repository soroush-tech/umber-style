// @vitest-environment jsdom
import { createCache, createLazyEngine, createMemorySheet, keyframes } from '@umber-style/core'
import { animation } from './animation'
import { scrub } from './scrub'
import { styleValue } from './styleValue'

const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'scrub-fade' })
let count = 0
const nextCache = () => createCache({ prefix: `sc${++count}`, sheet: createMemorySheet() })

afterEach(() => {
  document.head.innerHTML = ''
})

describe('scrub', () => {
  it('pauses the animation and puts it where the value is, by its delay', () => {
    const progress = styleValue(0.25, { cache: nextCache() })
    const style = scrub(progress, { keyframes: fade, duration: 400, easing: 'ease-in' })
    expect(style.animationPlayState).toBe('paused')
    expect(style.animationFillMode).toBe('both')
    expect(style.animationName).toBe(fade)
    expect(style.animationTimingFunction).toBe('ease-in')
    expect(style.animationDuration).toBe(400)
    expect(style.animationDelay).toBe(`calc(${progress} * -400ms)`)
    expect(style.animationDelay).toMatch(
      /^calc\(var\(--sc\d+-value-m[0-9a-z]+, 0.25\) \* -400ms\)$/
    )
  })

  it('takes what animation() returned, with a duration in seconds, and keeps the block of reduced motion last', () => {
    const progress = styleValue(0, { cache: nextCache() })
    const effect = animation({ keyframes: fade, duration: '1.5s', fill: 'forwards' })
    const style = scrub(progress, effect)
    expect(style.animationDelay).toBe(`calc(${progress} * -1500ms)`)
    expect(style.animationFillMode).toBe('both')
    expect(Object.keys(style).at(-1)).toBe('@media (prefers-reduced-motion: reduce)')
    expect(style['@media (prefers-reduced-motion: reduce)']).toEqual(
      effect['@media (prefers-reduced-motion: reduce)']
    )
  })

  it('lands on the end under reduced motion whatever the fill of the effect, as it holds its end', () => {
    const block = (direction: 'normal' | 'alternate-reverse') =>
      scrub(styleValue(0, { cache: nextCache() }), { keyframes: fade, duration: 100, direction })[
        '@media (prefers-reduced-motion: reduce)'
      ]
    expect(block('normal')).toMatchObject({
      animationDuration: '0s',
      animationDirection: 'normal',
      animationFillMode: 'both',
    })
    expect(block('alternate-reverse')).toMatchObject({ animationDirection: 'reverse' })
  })

  it('writes no block of reduced motion when the effect has none, and reads a duration in ms', () => {
    expect(
      scrub(styleValue(0, { cache: nextCache() }), { keyframes: fade, duration: '250ms' })
        .animationDelay
    ).toMatch(/\* -250ms\)$/)
    const progress = styleValue(0, { cache: nextCache() })
    const style = scrub(progress, { keyframes: fade, duration: '.5s', reduce: 'none' })
    expect(style.animationDelay).toBe(`calc(${progress} * -500ms)`)
    expect(Object.keys(style)).not.toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('becomes rules of its own, whose delay reads the variable of the value', () => {
    const cache = nextCache()
    const progress = styleValue(0, { cache })
    const sheet = createMemorySheet()
    const engine = createLazyEngine({
      cache: createCache({ prefix: cache.prefix, hasLayers: false, sheet }),
    })
    engine.css(scrub(progress, { keyframes: fade, duration: 300 }))
    const text = sheet.rules.join('\n')
    expect(text).toContain('animation-play-state:paused')
    expect(text).toMatch(/animation-delay:calc\(var\(--sc\d+-value-m[0-9a-z]+, ?0\) \* -300ms\)/)
  })

  it('rejects what a scrub cannot hold', () => {
    const progress = styleValue(0, { cache: nextCache() })
    const base = { keyframes: fade, duration: 400 }
    expect(() => scrub(progress, { ...base, duration: 'var(--x)' })).toThrow(TypeError)
    expect(() => scrub(progress, { ...base, duration: 0 })).toThrow(RangeError)
    expect(() => scrub(progress, { ...base, duration: Number.NaN })).toThrow(RangeError)
    for (const duration of ['1.', 'ms', '1.2.3s', '-1s']) {
      expect(() => scrub(progress, { ...base, duration })).toThrow(TypeError)
    }
    for (const duration of ['400ms', '1.2s', '.5s', '0.5s', '0ms']) {
      expect(() => scrub(progress, { ...base, duration })).not.toThrow(TypeError)
    }
    expect(() => scrub(progress, { ...base, delay: 100 })).toThrow(RangeError)
    expect(() => scrub(progress, { ...base, delay: '0s' })).not.toThrow()
    expect(() => scrub(progress, { ...base, iterations: 2 })).toThrow(RangeError)
    expect(() => scrub(progress, { ...base, iterations: 'infinite' })).toThrow(RangeError)
    expect(() => scrub(progress, { ...base, timeline: 'scroll()' })).toThrow(TypeError)
    const percent = styleValue('40%', { cache: nextCache() })
    expect(() => scrub(percent as never, base)).toThrow(TypeError)
  })
})
