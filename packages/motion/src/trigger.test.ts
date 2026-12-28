import {
  createCache,
  createLazyEngine,
  createMemorySheet,
  type WebStyleObject,
} from '@umber-style/core'
import { animation, animations } from './animation'
import { on, toggle } from './trigger'

/** The rules the engine writes for a style, with the class name of the rule written as `&`. */
function compile(style: WebStyleObject): string[] {
  const sheet = createMemorySheet()
  const engine = createLazyEngine({ cache: createCache({ hasLayers: false, prefix: 'm', sheet }) })
  engine.css(style)
  return sheet.rules.map((rule) => rule.replace(/\.m-[a-z0-9]+/g, '&'))
}

const REDUCED = '@media (prefers-reduced-motion: reduce){&{transition:none;}}'

/** The rule of the fallback that lets the animation of `on('enter')` run where script is off. */
const NO_SCRIPT =
  '@supports not (timeline-trigger: --x view()){@media (scripting: none){&{animation-play-state:running;}}}'

describe('reduced motion of builders spread into one object', () => {
  const fade = animation({ keyframes: 'fade', duration: 400 })
  const ANIMATION_REDUCED = '@media (prefers-reduced-motion: reduce){&{animation-name:none;}}'

  it('keeps both blocks of animation() and on() spread together', () => {
    const rules = compile({ ...fade, ...on('hover', { opacity: 1 }, { duration: 200 }) })
    expect(rules).toContain(ANIMATION_REDUCED)
    expect(rules).toContain(REDUCED)
  })

  it('keeps both blocks in the other order too', () => {
    const rules = compile({ ...on('hover', { opacity: 1 }, { duration: 200 }), ...fade })
    expect(rules).toContain(ANIMATION_REDUCED)
    expect(rules).toContain(REDUCED)
  })

  it('keeps the block of the last of two animation() calls, as it keeps their longhands', () => {
    const slide = animation({ keyframes: 'slide', duration: 100, reduce: 'none' })
    const rules = compile({ ...fade, ...slide })
    expect(rules.some((rule) => rule.includes('prefers-reduced-motion'))).toBe(true)
    expect(compile({ ...slide, ...fade })).toContain(ANIMATION_REDUCED)
  })

  it('writes the CSS of one builder as before', () => {
    expect(compile(fade).at(-1)).toBe(ANIMATION_REDUCED)
    expect(compile(on('toggle', { opacity: 1 }, { duration: 200 })).at(-1)).toBe(REDUCED)
    expect(Object.keys(on('hover', { opacity: 1 }, { duration: 200 }))).toContain(
      '@media (prefers-reduced-motion: reduce) '
    )
  })
})

describe('on: hover, focus and active', () => {
  it.each([
    ['hover', '&:hover'],
    ['focus', '&:focus-visible'],
    ['active', '&:active'],
  ] as const)('%s transitions to the end values under %s', (trigger, selector) => {
    expect(compile(on(trigger, { opacity: 1, backgroundColor: 'red' }, { duration: 200 }))).toEqual(
      [
        '&{transition:opacity 200ms ease, background-color 200ms ease;}',
        `${selector}{opacity:1;background-color:red;}`,
        REDUCED,
      ]
    )
  })

  it('gives each property the same duration, easing and delay', () => {
    const [rule] = compile(
      on('hover', { opacity: 1, scale: 1.1 }, { duration: 300, easing: 'ease-out', delay: 50 })
    )
    expect(rule).toBe('&{transition:opacity 300ms ease-out 50ms, scale 300ms ease-out 50ms;}')
  })

  it('writes custom properties and vendor properties as CSS names', () => {
    const style = on(
      'hover',
      { '--tint': 'red', WebkitMask: 'none', msTransform: 'none' },
      { duration: 1, reduce: 'none' }
    )
    expect(style.transition).toBe('--tint 1ms ease, -webkit-mask 1ms ease, -ms-transform 1ms ease')
  })

  it('writes no reduced-motion block with reduce none, and the main rules do not change', () => {
    const rules = compile(on('hover', { opacity: 1 }, { duration: 200, reduce: 'none' }))
    expect(rules).toEqual(['&{transition:opacity 200ms ease;}', '&:hover{opacity:1;}'])
  })

  it('keeps the state key, which React Native follows, and not a raw selector', () => {
    expect(Object.keys(on('focus', { opacity: 1 }, { duration: 1 }))).toEqual([
      'transition',
      '@state focused',
      '@media (prefers-reduced-motion: reduce) ',
    ])
  })
})

describe('on: toggle', () => {
  it('transitions to the end values under [data-on]', () => {
    expect(compile(on('toggle', { opacity: 1 }, { duration: 200 }))).toEqual([
      '&{transition:opacity 200ms ease;}',
      '&[data-on]{opacity:1;}',
      REDUCED,
    ])
  })

  it('sets, removes and flips data-on, and returns the new state', () => {
    const attributes = new Set<string>()
    const element = {
      toggleAttribute(name: string, force?: boolean) {
        const next = force ?? !attributes.has(name)
        if (next) attributes.add(name)
        else attributes.delete(name)
        return next
      },
    }
    expect(toggle(element)).toBe(true)
    expect(attributes.has('data-on')).toBe(true)
    expect(toggle(element)).toBe(false)
    expect(toggle(element, true)).toBe(true)
    expect(toggle(element, true)).toBe(true)
    expect(toggle(element, false)).toBe(false)
    expect(attributes.size).toBe(0)
  })
})

describe('on: a name that is not a trigger', () => {
  it('throws a TypeError that lists the triggers and names the pressed state', () => {
    // @ts-expect-error: the pressed state is 'active'
    expect(() => on('press', { opacity: 1 }, { duration: 200 })).toThrow(TypeError)
    // @ts-expect-error: a name that every object has is not one either
    expect(() => on('toString', { opacity: 1 }, { duration: 200 })).toThrow(
      `on(): "toString" is not a trigger. Use 'hover', 'focus', 'active', 'toggle' or 'enter'; the pressed state is 'active'.`
    )
  })
})

describe('on: enter', () => {
  const effect = animation({ keyframes: 'fade in', duration: 500 })

  it('adds the native trigger of the design studio, and the fallback only where it is missing', () => {
    expect(compile(on('enter', effect))).toEqual([
      '&{animation-name:fade in;animation-duration:500ms;animation-timing-function:linear;animation-delay:0ms;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:none;animation-timeline:auto;animation-range-start:normal;animation-range-end:normal;timeline-trigger:--fade-in-enter view() entry 0% exit 100%;animation-trigger:--fade-in-enter play-once;}',
      '@supports not (timeline-trigger: --x view()){&{animation-play-state:paused;animation-fill-mode:backwards;}}',
      '@supports not (timeline-trigger: --x view()){&[data-umber-in-view]{animation-play-state:running;}}',
      NO_SCRIPT,
      '@media (prefers-reduced-motion: reduce){&{animation-name:none;}}',
    ])
  })

  it.each([
    ['once', {}],
    ['with repeat', { repeat: true }],
  ])(
    'runs where script is off, after the paused declarations and before reduced motion: %s',
    (_name, options) => {
      for (const reduce of ['end', 'none'] as const) {
        for (const fill of ['none', 'forwards', 'backwards', 'both'] as const) {
          const made = animation({ keyframes: 'k', duration: 1, fill, reduce })
          const rules = compile(on('enter', made, options))
          expect(rules[3]).toBe(NO_SCRIPT)
          expect(rules).toHaveLength(reduce === 'end' ? 5 : 4)
        }
      }
    }
  )

  it('runs every animation of a list where script is off, with one declaration', () => {
    const list = animations([
      animation({ keyframes: 'a', duration: 1 }),
      animation({ keyframes: 'b', duration: 1, fill: 'forwards' }),
    ])
    expect(compile(on('enter', list))[3]).toBe(NO_SCRIPT)
  })

  it('lands an effect that holds its end under reduced motion, after the fallback', () => {
    const held = animation({ keyframes: 'k', duration: 500, fill: 'both' })
    expect(compile(on('enter', held)).at(-1)).toBe(
      '@media (prefers-reduced-motion: reduce){&{animation-duration:0s;animation-delay:0s;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;}}'
    )
  })

  it('plays forwards and backwards with repeat', () => {
    const [rule] = compile(on('enter', effect, { repeat: true }))
    expect(rule).toContain('animation-trigger:--fade-in-enter play-forwards play-backwards;')
  })

  it('marks the in-view rule of the fallback as repeated, which is how the observer knows', () => {
    expect(compile(on('enter', effect, { repeat: true }))[2]).toBe(
      '@supports not (timeline-trigger: --x view()){&[data-umber-in-view]{animation-play-state:running;--umber-enter:repeat;}}'
    )
  })

  it('makes the fill of the fallback one that shows the first keyframe', () => {
    const fillOf = (fill: 'none' | 'forwards' | 'backwards' | 'both') =>
      compile(on('enter', animation({ keyframes: 'k', duration: 1, fill })))[1]
    expect(fillOf('none')).toContain('animation-fill-mode:backwards;')
    expect(fillOf('forwards')).toContain('animation-fill-mode:both;')
    expect(fillOf('backwards')).toContain('animation-fill-mode:backwards;')
    expect(fillOf('both')).toContain('animation-fill-mode:both;')
  })

  it('names the trigger from a list of animations, and holds each fill', () => {
    const list = animations([
      animation({ keyframes: 'a', duration: 1 }),
      animation({ keyframes: 'b', duration: 1, fill: 'forwards' }),
    ])
    const rules = compile(on('enter', list))
    expect(rules[0]).toContain('timeline-trigger:--a--b-enter view()')
    expect(rules[1]).toContain('animation-fill-mode:backwards, both;')
  })

  it('is refused by animations(), by its type and with a TypeError that names the supported form', () => {
    const plain = animation({ keyframes: 'a', duration: 1 })
    // @ts-expect-error: the join would lose the trigger of an on('enter') result
    expect(() => animations([plain, on('enter', plain)])).toThrow(TypeError)
    // @ts-expect-error: the same when it is alone in the list
    expect(() => animations([on('enter', plain)])).toThrow(
      "on('enter', animations([a, b]), options)"
    )
  })

  it('writes what React Native runs in a native part: held and paused until the in-view prop, or no animation until then with repeat', () => {
    expect((on('enter', effect) as Record<string, unknown>).native).toEqual({
      animationPlayState: 'paused',
      animationFillMode: 'backwards',
      '&[data-umber-in-view]': { animationPlayState: 'running' },
    })
    expect((on('enter', effect, { repeat: true }) as Record<string, unknown>).native).toEqual({
      animationName: 'none',
      '&[data-umber-in-view]': { animationName: 'fade in' },
    })
  })

  it('writes no reduced-motion block when the animation has none', () => {
    const rules = compile(on('enter', animation({ keyframes: 'k', duration: 1, reduce: 'none' })))
    expect(rules).toHaveLength(4)
  })
})
