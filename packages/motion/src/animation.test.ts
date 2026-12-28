import {
  createCache,
  createLazyEngine,
  createMemorySheet,
  type WebStyleObject,
} from '@umber-style/core'
import { animation, animations } from './animation'
import { scroll, view, viewTimeline } from './timeline'

/** The rules the engine writes for a style. */
function compile(style: WebStyleObject): string[] {
  const sheet = createMemorySheet()
  const engine = createLazyEngine({ cache: createCache({ hasLayers: false, prefix: 'm', sheet }) })
  engine.css(style)
  return sheet.rules.map((rule) => rule.replace(/^\.m-[a-z0-9]+/, '&'))
}

describe('animation', () => {
  it('returns the longhands in the order of the design studio, with the defaults', () => {
    const style = animation({ keyframes: 'fade-1', duration: 1000 })
    expect(Object.keys(style)).toEqual([
      'animationName',
      'animationDuration',
      'animationTimingFunction',
      'animationDelay',
      'animationIterationCount',
      'animationDirection',
      'animationFillMode',
      'animationTimeline',
      'animationRangeStart',
      'animationRangeEnd',
      '@media (prefers-reduced-motion: reduce)',
    ])
    expect(style).toEqual({
      animationName: 'fade-1',
      animationDuration: 1000,
      animationTimingFunction: 'linear',
      animationDelay: 0,
      animationIterationCount: 1,
      animationDirection: 'normal',
      animationFillMode: 'none',
      animationTimeline: 'auto',
      animationRangeStart: 'normal',
      animationRangeEnd: 'normal',
      '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
    })
  })

  it('takes every option', () => {
    expect(
      animation({
        keyframes: 'k',
        duration: 'var(--d)',
        delay: 250,
        easing: 'ease-in',
        iterations: 'infinite',
        direction: 'alternate',
        fill: 'both',
        composition: 'add',
        timeline: '--section',
        range: { start: 'entry-crossing 0%', end: '75%' },
        reduce: 'none',
      })
    ).toEqual({
      animationName: 'k',
      animationDuration: 'var(--d)',
      animationTimingFunction: 'ease-in',
      animationDelay: 250,
      animationIterationCount: 'infinite',
      animationDirection: 'alternate',
      animationFillMode: 'both',
      animationTimeline: '--section',
      animationRangeStart: 'entry-crossing 0%',
      animationRangeEnd: '75%',
      animationComposition: 'add',
    })
  })

  it('writes the composition only when it is not replace', () => {
    expect(animation({ keyframes: 'k', duration: 1, composition: 'replace' })).not.toHaveProperty(
      'animationComposition'
    )
    expect(animation({ keyframes: 'k', duration: 1, composition: 'accumulate' })).toHaveProperty(
      'animationComposition',
      'accumulate'
    )
  })

  it('writes Infinity iterations as infinite, and keeps zero and a fraction', () => {
    const count = (iterations: number) =>
      animation({ keyframes: 'k', duration: 1, iterations }).animationIterationCount
    expect(count(Infinity)).toBe('infinite')
    expect(count(0)).toBe(0)
    expect(count(2.5)).toBe(2.5)
    expect(
      compile(animation({ keyframes: 'k', duration: 1, iterations: Infinity, reduce: 'none' }))[0]
    ).toContain('animation-iteration-count:infinite;')
  })

  it('throws a RangeError for iterations that are negative or NaN', () => {
    for (const iterations of [-1, -0.5, -Infinity, NaN]) {
      expect(() => animation({ keyframes: 'k', duration: 1, iterations })).toThrow(RangeError)
    }
  })

  it('defaults the duration to auto on a timeline other than the document', () => {
    expect(animation({ keyframes: 'k', timeline: view() }).animationDuration).toBe('auto')
    expect(animation({ keyframes: 'k', timeline: scroll({ axis: 'y' }) })).toMatchObject({
      animationDuration: 'auto',
      animationTimeline: 'scroll(y)',
    })
    expect(animation({ keyframes: 'k', timeline: 'none' }).animationDuration).toBe('auto')
    expect(animation({ keyframes: 'k', timeline: view(), duration: 500 }).animationDuration).toBe(
      500
    )
  })

  it('throws a TypeError for the document timeline with no duration', () => {
    expect(() => animation({ keyframes: 'k' } as never)).toThrow(TypeError)
    expect(() => animation({ keyframes: 'k', timeline: 'auto' } as never)).toThrow(TypeError)
  })

  it('throws a TypeError for a named timeline that is not a dashed identifier', () => {
    expect(() => animation({ keyframes: 'k', timeline: '--bad name' })).toThrow(TypeError)
    expect(() => animation({ keyframes: 'k', timeline: '--' })).toThrow(TypeError)
  })

  it('throws a TypeError for a range that is not written as CSS takes it', () => {
    const bad = (range: unknown) => () =>
      animation({ keyframes: 'k', timeline: view(), range: range as never })
    expect(bad({ start: 'middle 10%', end: 'normal' })).toThrow(TypeError)
    expect(bad({ start: 'normal', end: '10px' })).toThrow(TypeError)
  })

  it('compiles to the declarations the design studio writes for a 1000ms linear effect', () => {
    expect(
      compile(animation({ keyframes: 'opacity-fade', duration: 1000, reduce: 'none' }))
    ).toEqual([
      '&{animation-name:opacity-fade;animation-duration:1000ms;animation-timing-function:linear;animation-delay:0ms;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:none;animation-timeline:auto;animation-range-start:normal;animation-range-end:normal;}',
    ])
  })

  it('compiles a view timeline effect to the declarations the design studio writes', () => {
    const [rule] = compile(
      animation({
        keyframes: 'k',
        timeline: view(),
        range: { start: 'cover 10%', end: 'contain 90%' },
      })
    )
    expect(rule).toContain('animation-timeline:view();')
    expect(rule).toContain('animation-duration:auto;')
    expect(rule).toContain('animation-range-start:cover 10%;animation-range-end:contain 90%;')
  })

  it('compiles inside a nested block, on its selector', () => {
    expect(
      compile({
        '&::before': animation({
          keyframes: 'k',
          duration: 200,
          composition: 'add',
          reduce: 'none',
        }),
      })
    ).toEqual([
      '&::before{animation-name:k;animation-duration:200ms;animation-timing-function:linear;animation-delay:0ms;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:none;animation-timeline:auto;animation-range-start:normal;animation-range-end:normal;animation-composition:add;}',
    ])
  })

  it('writes the reduced-motion block after the longhands, which stay as they are', () => {
    const rules = compile(animation({ keyframes: 'k', duration: 200, fill: 'forwards' }))
    expect(rules).toHaveLength(2)
    expect(rules[0]).toContain('animation-fill-mode:forwards;')
    expect(rules[1].replace(/.m-[a-z0-9]+/, '&')).toBe(
      '@media (prefers-reduced-motion: reduce){&{animation-duration:0s;animation-delay:0s;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;}}'
    )
  })

  // With no time and one pass, `normal` ends on the last keyframe and `reverse` on the first.
  it.each([
    ['normal', 3, 'normal'],
    ['normal', 2, 'normal'],
    ['reverse', 3, 'reverse'],
    ['reverse', 2, 'reverse'],
    ['alternate', 3, 'normal'],
    ['alternate', 2, 'reverse'],
    ['alternate-reverse', 3, 'reverse'],
    ['alternate-reverse', 2, 'normal'],
    ['normal', 0, 'reverse'],
    ['reverse', 0, 'normal'],
    ['alternate', 0, 'reverse'],
    ['alternate-reverse', 0, 'normal'],
  ] as const)(
    'lands a held animation, %s for a count of %i, on the keyframe it ends on',
    (direction, iterations, landing) => {
      for (const fill of ['forwards', 'both'] as const) {
        const style = animation({ keyframes: 'k', duration: 1, direction, iterations, fill })
        expect(style['@media (prefers-reduced-motion: reduce)']).toEqual({
          animationDuration: '0s',
          animationDelay: '0s',
          animationIterationCount: 1,
          animationDirection: landing,
          animationFillMode: 'both',
          animationTimeline: 'auto',
        })
      }
    }
  )

  it('removes an animation that does not hold its end, is endless or stops within a pass', () => {
    const block = (options: { fill?: 'none' | 'backwards' | 'both'; iterations?: number }) =>
      animation({ keyframes: 'k', duration: 1, ...options })[
        '@media (prefers-reduced-motion: reduce)'
      ]
    for (const options of [
      { fill: 'none' },
      { fill: 'backwards' },
      { fill: 'both', iterations: Infinity },
      { fill: 'both', iterations: 1.5 },
    ] as const) {
      expect(block(options)).toEqual({ animationName: 'none' })
    }
    expect(
      compile(animation({ keyframes: 'k', duration: 1, iterations: 'infinite', fill: 'both' }))[1]
    ).toMatch(/^@media \(prefers-reduced-motion: reduce\)\{[^{]+\{animation-name:none;\}\}$/)
  })

  it('writes no block with reduce none', () => {
    expect(animation({ keyframes: 'k', duration: 1, reduce: 'none' })).not.toHaveProperty(
      '@media (prefers-reduced-motion: reduce)'
    )
  })

  it('spreads into a style next to other properties and the timeline styles', () => {
    const style: WebStyleObject = {
      color: 'red',
      ...viewTimeline('--section', { axis: 'x' }),
      ...animation({ keyframes: 'k', duration: 10 }),
    }
    expect(compile(style)[0]).toContain('view-timeline-name:--section;view-timeline-axis:x;')
  })
})

describe('animations', () => {
  const fade = animation({ keyframes: 'fade', duration: 300, delay: 20, reduce: 'none' })
  const spin = animation({
    keyframes: 'spin',
    duration: '2s',
    easing: 'ease-in',
    iterations: 'infinite',
    fill: 'forwards',
    reduce: 'none',
  })

  it('joins each longhand into a comma list, in order, a number as milliseconds', () => {
    expect(animations([fade, spin])).toEqual({
      animationName: 'fade, spin',
      animationDuration: '300ms, 2s',
      animationTimingFunction: 'linear, ease-in',
      animationDelay: '20ms, 0ms',
      animationIterationCount: '1, infinite',
      animationDirection: 'normal, normal',
      animationFillMode: 'none, forwards',
      animationTimeline: 'auto, auto',
      animationRangeStart: 'normal, normal',
      animationRangeEnd: 'normal, normal',
    })
  })

  it('writes no composition when none of them has one', () => {
    expect(animations([fade, spin])).not.toHaveProperty('animationComposition')
  })

  it('fills replace for the ones with no composition when another has one', () => {
    const add = animation({ keyframes: 'add', duration: 1, composition: 'add' })
    expect(animations([fade, add, spin]).animationComposition).toBe('replace, add, replace')
  })

  it('joins the reduced-motion blocks, an item with none counting as its own values', () => {
    const reduced = animation({ keyframes: 'r', duration: 100, fill: 'both' })
    expect(animations([fade, reduced, spin])['@media (prefers-reduced-motion: reduce)']).toEqual({
      animationDuration: '300ms, 0s, 2s',
      animationDelay: '20ms, 0s, 0ms',
      animationIterationCount: '1, 1, infinite',
      animationDirection: 'normal, normal, normal',
      animationFillMode: 'none, both, forwards',
      animationTimeline: 'auto, auto, auto',
    })
  })

  it('has none in the place of a removed animation, and the others keep theirs', () => {
    const flash = animation({ keyframes: 'flash', duration: 100 })
    const enter = animation({ keyframes: 'enter', duration: 200, delay: 50, fill: 'both' })
    const pulse = animation({ keyframes: 'pulse', duration: 300, iterations: 'infinite' })
    expect(
      animations([flash, enter, pulse, fade])['@media (prefers-reduced-motion: reduce)']
    ).toEqual({
      animationName: 'none, enter, none, fade',
      animationDuration: '100ms, 0s, 300ms, 300ms',
      animationDelay: '0ms, 0s, 0ms, 20ms',
      animationIterationCount: '1, 1, infinite, 1',
      animationDirection: 'normal, normal, normal, normal',
      animationFillMode: 'none, both, none, none',
      animationTimeline: 'auto, auto, auto, auto',
    })
    // A list joined again keeps its places.
    expect(
      animations([animations([flash, enter]), pulse])['@media (prefers-reduced-motion: reduce)']
    ).toMatchObject({ animationName: 'none, enter, none' })
    // With every block a removal, the names are all the block sets.
    expect(animations([flash, pulse])['@media (prefers-reduced-motion: reduce)']).toEqual({
      animationName: 'none, none',
    })
  })

  it('writes no reduced-motion block when none of them has one', () => {
    expect(animations([fade, spin])).not.toHaveProperty('@media (prefers-reduced-motion: reduce)')
  })

  it('compiles to one rule with the lists', () => {
    expect(compile(animations([fade, spin]))[0]).toContain(
      'animation-name:fade, spin;animation-duration:300ms, 2s;'
    )
  })
})
