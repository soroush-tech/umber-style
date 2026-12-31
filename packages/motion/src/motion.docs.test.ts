import {
  createCache,
  createEngine,
  createLazyEngine,
  createMemorySheet,
  keyframes,
  ms,
  type StyleInput,
  type WebStyleObject,
} from '@umber-style/core'
import {
  anticipate,
  animation,
  animations,
  bounce,
  bounces,
  clamp,
  cubicBezier,
  easeInOut,
  easeOut,
  evaluate,
  fromCss,
  hold,
  interpolate,
  linear,
  mirrorEasing,
  mix,
  observeInView,
  on,
  overshoot,
  progress,
  progressAt,
  quadIn,
  reverseEasing,
  scroll,
  scrollTimeline,
  spring,
  springs,
  stagger,
  steps,
  timelineScope,
  toCss,
  toggle,
  transition,
  transitions,
  view,
  viewTimeline,
  wiggle,
  wrap,
  type AnimateOptions,
} from '@umber-style/motion'

// The examples of docs/motion.md and of the reference pages (*.docs.md). Each region is copied into its
// page as it is.

/** The rules the engine writes for a style, with the class name written as `&`. */
function compile(style: WebStyleObject): string[] {
  const sheet = createMemorySheet()
  const engine = createLazyEngine({ cache: createCache({ hasLayers: false, prefix: 'm', sheet }) })
  engine.css(style)
  return sheet.rules.map((rule) => rule.replace(/\.m-[a-z0-9]+/g, '&'))
}

// region: fade
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })
// endregion: fade

describe('easing values', () => {
  it('are CSS strings', () => {
    // region: easing-values
    const standard = cubicBezier(0.2, 0, 0, 1) // 'cubic-bezier(0.2, 0, 0, 1)'
    const quarters = steps(4) // 'steps(4, jump-end)'
    const flat = hold // 'steps(1, end)': the value of a keyframe until the next one
    const ramp = linear([0, { value: 0.8, at: 0.5 }, 1]) // a linear() ramp
    const settle = spring({ stiffness: 170, damping: 26, mass: 1 }) // sampled into a linear() ramp
    const drop = bounce({ bounces: 3, damping: 35, mass: 1 })
    const shake = wiggle({ wiggles: 3, damping: 20, mass: 1 })
    const past = overshoot({ damping: 20, mass: 1 })
    // endregion: easing-values
    expect(standard).toBe('cubic-bezier(0.2, 0, 0, 1)')
    expect(quarters).toBe('steps(4, jump-end)')
    expect(flat).toBe('steps(1, end)')
    expect(ramp).toMatch(/^linear\(0 0%, 0\.8 50%, 1 100%\)$/)
    for (const physics of [settle, drop, shake, past]) {
      expect(physics).toMatch(/^linear\(0 0%, .* 100%\)$/)
    }
    // The same call is the same string: the sampling is done once.
    expect(spring({ stiffness: 170, damping: 26, mass: 1 })).toBe(settle)
  })

  it('goes into a style and the cache writes it as it is', () => {
    // region: easing-in-style
    const style = {
      animationName: fade,
      animationDuration: 600,
      animationTimingFunction: spring({ stiffness: 170, damping: 26, mass: 1 }),
    }
    // endregion: easing-in-style
    const [, rule] = compile(style)
    expect(rule).toContain(`animation-timing-function:${style.animationTimingFunction};`)
  })

  it('reads and writes the description of an easing', () => {
    // region: easing-css
    toCss({ kind: 'bezier', x1: 0.2, y1: 0, x2: 0, y2: 1 }) // 'cubic-bezier(0.2, 0, 0, 1)'
    fromCss('ease-in') // { kind: 'bezier', x1: 0.42, y1: 0, x2: 1, y2: 1 }
    fromCss('steps(1, jump-end)') // { kind: 'hold' }
    fromCss('wobble') // undefined: a refusal is a value, not an exception
    // endregion: easing-css
    expect(toCss({ kind: 'bezier', x1: 0.2, y1: 0, x2: 0, y2: 1 })).toBe(
      'cubic-bezier(0.2, 0, 0, 1)'
    )
    expect(fromCss('ease-in')).toEqual({ kind: 'bezier', x1: 0.42, y1: 0, x2: 1, y2: 1 })
    expect(fromCss('steps(1, jump-end)')).toEqual({ kind: 'hold' })
    expect(fromCss('wobble')).toBeUndefined()
  })

  it('has presets by name', () => {
    // region: easing-presets
    const presets = [
      easeOut, // 'cubic-bezier(0, 0, 0.58, 1)'
      quadIn, // one of the seven families: sine, quad, cubic, quart, quint, expo, circ
      springs.gentle, // a frozen group by kind: springs, bounces, wiggles, overshoots
      bounces.firm,
    ]
    // endregion: easing-presets
    expect(presets[0]).toBe('cubic-bezier(0, 0, 0.58, 1)')
    expect(presets[2]).toMatch(/^linear[(]/)
    expect(presets[3]).toMatch(/^linear[(]/)
  })

  it('is turned round, mirrored or made to pull back', () => {
    // region: easing-helpers
    const backwards = reverseEasing(cubicBezier(0.2, 0, 0, 1)) // 'cubic-bezier(1, 0, 0.8, 1)': a bezier stays a bezier
    const inOut = mirrorEasing(quadIn) // an in-easing made in-out, sampled into a linear() ramp
    const pullBack = anticipate // pulls back first, then overshoots in
    // endregion: easing-helpers
    expect(backwards).toBe('cubic-bezier(1, 0, 0.8, 1)')
    expect(inOut).toMatch(/^linear[(]/)
    expect(pullBack).toMatch(/^linear[(]/)
    // Reversing a step easing gives a steep ramp, not a jump: use steps(n, 'jump-start').
    expect(reverseEasing(steps(2))).toMatch(/^linear[(]/)
  })
})

describe('motion tokens', () => {
  it('declares the numbers of motion.duration in ms and keeps the easing strings', () => {
    const warn = vi.spyOn(console, 'warn')
    // region: motion-tokens
    const theme = {
      motion: {
        duration: { fast: ms(150), slow: ms(400) },
        easing: { standard: cubicBezier(0.2, 0, 0, 1) },
      },
    }
    const engine = createEngine(theme, { prefix: 'app', cache: createCache({ prefix: 'app' }) })
    const { motion } = engine.refs

    const style = {
      ...animation({
        keyframes: fade,
        duration: motion.duration.fast,
        easing: motion.easing.standard,
      }),
    }
    // motion.duration.fast is 'var(--app-motion-duration-fast)', declared as 150ms
    // endregion: motion-tokens
    expect(motion.duration.fast).toBe('var(--app-motion-duration-fast)')
    expect(style.animationDuration).toBe('var(--app-motion-duration-fast)')
    expect(style.animationTimingFunction).toBe('var(--app-motion-easing-standard)')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
    // The theme as given, which is what useTheme() gives on the web: text, not a number.
    const fast = theme.motion.duration.fast
    expect(fast).toBe('150ms')
    // @ts-expect-error what takes a duration in JavaScript takes a number of milliseconds
    const options: AnimateOptions = { duration: fast }
    expect(options.duration).toBe('150ms')
  })

  it('declares the durations of the example of docs/tokens.md, a zero with its unit', () => {
    const sheet = createMemorySheet()
    const theme = { motion: { duration: { fast: ms(150), none: ms(0) } } }
    const engine = createEngine(theme, {
      prefix: 'tok',
      cache: createCache({ prefix: 'tok', sheet }),
    })
    const { duration } = engine.refs.motion
    engine.css({ transitionDuration: duration.fast, transitionDelay: duration.none })
    engine.themeClass(theme)
    const text = engine.cache.extract().css
    expect(text).toContain('--tok-motion-duration-fast:150ms;')
    expect(text).toContain('--tok-motion-duration-none:0ms;')
  })
})

describe('animation', () => {
  it('runs keyframes with the longhands', () => {
    // region: animation
    const appear = animation({
      keyframes: fade, // the name keyframes() returned
      duration: 400, // milliseconds; a token or '0.4s' is written as it is
      easing: easeOut, // the default easing of each keyframe
      fill: 'both',
    })
    // endregion: animation
    expect(compile(appear)).toEqual([
      '@keyframes fade-1acbpvw{0%{opacity:0;}100%{opacity:1;}}',
      '&{animation-name:fade-1acbpvw;animation-duration:400ms;animation-timing-function:cubic-bezier(0, 0, 0.58, 1);animation-delay:0ms;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;animation-range-start:normal;animation-range-end:normal;}',
      '@media (prefers-reduced-motion: reduce){&{animation-duration:0s;animation-delay:0s;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;}}',
    ])
  })

  it('runs several animations at once', () => {
    const appear = animation({ keyframes: fade, duration: 400, fill: 'both' })
    // region: animations
    const both = animations([
      appear,
      animation({ keyframes: fade, duration: 'var(--d)', delay: 100 }),
    ])
    // each longhand becomes a comma list: animationName 'fade-1acbpvw, fade-1acbpvw'
    // endregion: animations
    expect(both.animationDuration).toBe('400ms, var(--d)')
    expect(both.animationDelay).toBe('0ms, 100ms')
  })

  it('takes one delay for every animation of a list, written over its list', () => {
    const appear = animation({ keyframes: fade, duration: 400, fill: 'both' })
    const both = animations([appear, animation({ keyframes: fade, duration: 600, delay: 100 })])
    // region: animations-delay
    const late = { ...both, animationDelay: 200 } // both animations start after 200ms
    // endregion: animations-delay
    const rule = compile(late)[1]
    expect(rule).toContain('animation-duration:400ms, 600ms;')
    expect(rule).toContain('animation-delay:200ms;')
    expect(rule).not.toContain('animation-delay:0ms, 100ms')
  })

  it('joins two animations that both set transform by adding the later one', () => {
    // region: composition-add
    const lean = keyframes(
      { from: { transform: 'skewX(0deg)' }, to: { transform: 'skewX(15deg)' } },
      { label: 'lean' }
    )
    const drop = keyframes(
      { from: { transform: 'translateY(0px)' }, to: { transform: 'translateY(50px)' } },
      { label: 'drop' }
    )
    const leanAndDrop = animations([
      animation({ keyframes: lean, duration: 400, easing: easeOut }),
      // Appended to the transform under it, the skew, and not written over it.
      animation({ keyframes: drop, duration: 900, easing: easeInOut, composition: 'add' }),
    ])
    // endregion: composition-add
    expect(compile(leanAndDrop)).toMatchInlineSnapshot(`
      [
        "@keyframes lean-dr2pkg{0%{transform:skewX(0deg);}100%{transform:skewX(15deg);}}",
        "@keyframes drop-13htow8{0%{transform:translateY(0px);}100%{transform:translateY(50px);}}",
        "&{animation-name:lean-dr2pkg, drop-13htow8;animation-duration:400ms, 900ms;animation-timing-function:cubic-bezier(0, 0, 0.58, 1), cubic-bezier(0.42, 0, 0.58, 1);animation-delay:0ms, 0ms;animation-iteration-count:1, 1;animation-direction:normal, normal;animation-fill-mode:none, none;animation-timeline:auto, auto;animation-range-start:normal, normal;animation-range-end:normal, normal;animation-composition:replace, add;}",
        "@media (prefers-reduced-motion: reduce){&{animation-name:none, none;}}",
      ]
    `)
  })

  it('moves and turns an element with two transform properties of their own', () => {
    // region: composition-properties
    const shift = keyframes(
      { from: { translate: '0px 0px' }, to: { translate: '0px 50px' } },
      { label: 'shift' }
    )
    const turning = keyframes(
      { from: { rotate: '0deg' }, to: { rotate: '90deg' } },
      { label: 'turning' }
    )
    const shiftAndTurn = animations([
      animation({ keyframes: shift, duration: 900, easing: easeInOut }),
      animation({ keyframes: turning, duration: 400, easing: easeOut }),
    ])
    // endregion: composition-properties
    expect(compile(shiftAndTurn)).toMatchInlineSnapshot(`
      [
        "@keyframes shift-1y8ovca{0%{translate:0px 0px;}100%{translate:0px 50px;}}",
        "@keyframes turning-15i9957{0%{rotate:0deg;}100%{rotate:90deg;}}",
        "&{animation-name:shift-1y8ovca, turning-15i9957;animation-duration:900ms, 400ms;animation-timing-function:cubic-bezier(0.42, 0, 0.58, 1), cubic-bezier(0, 0, 0.58, 1);animation-delay:0ms, 0ms;animation-iteration-count:1, 1;animation-direction:normal, normal;animation-fill-mode:none, none;animation-timeline:auto, auto;animation-range-start:normal, normal;animation-range-end:normal, normal;}",
        "@media (prefers-reduced-motion: reduce){&{animation-name:none, none;}}",
      ]
    `)
  })

  it('lets a delay of a function of props win over the reduced-motion block of a fixed style', () => {
    const appear = animation({ keyframes: fade, duration: 400, fill: 'both' })
    /** The rules of a component with these styles, in the order they are written. */
    const rulesOf = (styles: StyleInput[]) => {
      const sheet = createMemorySheet()
      const engine = createLazyEngine({
        cache: createCache({ prefix: 'p', sheet }),
      })
      engine.createStyler({}, styles).getClassName({ wait: 200 }, undefined, {})
      return sheet.rules
    }
    const later = ({ wait }: { wait: number }) => ({ animationDelay: wait })
    const split = rulesOf([appear, later as StyleInput]).join('\n')
    // Two classes: the delay comes after the block, and neither selector is stronger.
    expect(split.indexOf('animation-delay:200ms')).toBeGreaterThan(
      split.indexOf('animation-delay:0s')
    )
    const together = ({ wait }: { wait: number }) => ({ ...appear, animationDelay: wait })
    const inside = ({ wait }: { wait: number }) =>
      animation({ keyframes: fade, duration: 400, fill: 'both', delay: wait })
    for (const style of [together, inside]) {
      const text = rulesOf([style as StyleInput]).join('\n')
      expect(text.lastIndexOf('animation-delay:0s')).toBeGreaterThan(
        text.indexOf('animation-delay:200ms')
      )
    }
  })

  it('throws for a document timeline with no duration', () => {
    // @ts-expect-error the type asks for a duration on the document timeline
    expect(() => animation({ keyframes: fade })).toThrow(TypeError)
  })
})

describe('transition', () => {
  it('writes the shorthand, one or a list', () => {
    // region: transition
    const one = transition({ property: 'opacity', duration: 300 })
    // { transition: 'opacity 300ms ease' }
    const list = transitions([
      transition({ property: 'opacity', duration: 300 }),
      transition({ property: 'transform', duration: 200, easing: easeOut, delay: 50 }),
    ])
    // { transition: 'opacity 300ms ease, transform 200ms cubic-bezier(0, 0, 0.58, 1) 50ms' }
    // endregion: transition
    expect(one).toEqual({ transition: 'opacity 300ms ease' })
    expect(list).toEqual({
      transition: 'opacity 300ms ease, transform 200ms cubic-bezier(0, 0, 0.58, 1) 50ms',
    })
  })
})

describe('timelines', () => {
  it('runs an animation over the scroll of the page', () => {
    // region: timeline-scroll
    const progressBar = animation({
      keyframes: fade,
      timeline: scroll({ source: 'root' }), // 'scroll(root)'; the timeline sets the pace
      fill: 'both',
    })
    // endregion: timeline-scroll
    expect(progressBar.animationTimeline).toBe('scroll(root)')
    expect(progressBar.animationDuration).toBe('auto')
  })

  it('runs an animation over a range of the view of an element', () => {
    // region: timeline-view
    const reveal = animation({
      keyframes: fade,
      timeline: view(), // 'view()': the element's own visibility in its scroller
      range: { start: 'entry 0%', end: 'cover 40%' },
      fill: 'both',
    })
    // endregion: timeline-view
    expect(reveal.animationTimeline).toBe('view()')
    expect([reveal.animationRangeStart, reveal.animationRangeEnd]).toEqual([
      'entry 0%',
      'cover 40%',
    ])
    expect(view({ axis: 'x', inset: '10px' })).toBe('view(x 10px)')
    expect(scroll({ source: 'root', axis: 'y' })).toBe('scroll(root y)')
    // A bare range name is refused: the percentage is always written.
    expect(() =>
      animation({
        keyframes: fade,
        timeline: view(),
        range: { start: 'cover' as 'normal', end: 'normal' },
      })
    ).toThrow(TypeError)
  })

  it('names a timeline so that another element runs over it', () => {
    // region: timeline-named
    const section = {
      ...viewTimeline('--section'), // on the subject: { viewTimelineName: '--section' }
    }
    const page = { ...timelineScope('--section') } // on a common ancestor
    // The heading is not inside the section, but its parallax follows the section's scroll.
    const heading = animation({
      keyframes: fade,
      timeline: '--section',
      range: { start: 'cover 0%', end: 'cover 100%' },
      fill: 'both',
    })
    // endregion: timeline-named
    expect(section).toEqual({ viewTimelineName: '--section' })
    expect(page).toEqual({ timelineScope: '--section' })
    expect(heading.animationTimeline).toBe('--section')
    expect(scrollTimeline('--page', { axis: 'x' })).toEqual({
      scrollTimelineName: '--page',
      scrollTimelineAxis: 'x',
    })
    expect(() => viewTimeline('--a; color: red')).toThrow(TypeError)
  })
})

describe('triggers', () => {
  it('moves to the end values on hover, focus or press', () => {
    // region: on-hover
    const button = {
      opacity: 0.8,
      ...on('hover', { opacity: 1, backgroundColor: 'red' }, { duration: 200 }),
    }
    // endregion: on-hover
    expect(compile(button)).toEqual([
      '&{opacity:0.8;transition:opacity 200ms ease, background-color 200ms ease;}',
      '&:hover{opacity:1;background-color:red;}',
      '@media (prefers-reduced-motion: reduce){&{transition:none;}}',
    ])
  })

  it('puts two states on one element with one transition list', () => {
    // region: on-two-states
    const hover = on('hover', { opacity: 1 }, { duration: 200 })
    const active = on('active', { transform: 'scale(0.96)' }, { duration: 100 })
    // Each on() writes its own `transition`, so the list of both goes last.
    const button = { opacity: 0.8, ...hover, ...active, ...transitions([hover, active]) }
    // endregion: on-two-states
    expect(compile(button)).toEqual([
      '&{opacity:0.8;transition:opacity 200ms ease, transform 100ms ease;}',
      '&:hover{opacity:1;}',
      '@media (prefers-reduced-motion: reduce){&{transition:none;}}',
      '&:active{transform:scale(0.96);}',
    ])
  })

  it('lists a property of both states twice, and turns both off where one asks for it', () => {
    const hover = on('hover', { opacity: 1 }, { duration: 200, reduce: 'none' })
    const active = on('active', { opacity: 0.6 }, { duration: 100 })
    const rules = compile({ ...hover, ...active, ...transitions([hover, active]) })
    expect(rules[0]).toBe('&{transition:opacity 200ms ease, opacity 100ms ease;}')
    expect(rules.at(-1)).toBe('@media (prefers-reduced-motion: reduce){&{transition:none;}}')
  })

  it('keeps the transitions that the element has', () => {
    // region: on-keep
    // The style of a component, with a transition of its own.
    const button = {
      opacity: 0.8,
      transition: 'color 90ms linear',
      '&:hover': { color: 'red' },
    }
    // Added to one button: <Button style={hover} />
    const hover = on('hover', { opacity: 1 }, { duration: 400, keep: true })
    // endregion: on-keep
    expect(compile({ ...button, ...hover })).toEqual([
      '&{opacity:0.8;transition:color 90ms linear, opacity 400ms ease;}',
      '@media (prefers-reduced-motion: reduce){&{transition:color 90ms linear, opacity 0s;}}',
      '&:hover{color:red;}',
      '&:hover{opacity:1;}',
    ])
  })

  it('keeps what a list names, with a timing for each state', () => {
    // region: on-keep-list
    const fade = transition({ property: 'background-color', duration: 250 })
    const soft = on('hover', { opacity: 0.8 }, { duration: 200, keep: ['color', fade] })
    const press = on('active', { opacity: 0.4 }, { duration: 80, keep: ['color'] })
    // endregion: on-keep-list
    const rules = compile({ transition: 'color 90ms, width 1s', ...soft, ...press })
    expect(rules).toMatchInlineSnapshot(`
      [
        "&{transition:background-color 250ms ease, color 90ms, opacity 200ms ease;}",
        "@media (prefers-reduced-motion: reduce){&{transition:background-color 250ms ease, color 90ms, opacity 0s;}}",
        "&:hover{opacity:0.8;}",
        "&:active{opacity:0.4;transition:background-color 250ms ease, color 90ms, opacity 80ms ease;}",
        "@media (prefers-reduced-motion: reduce){&:active{transition:background-color 250ms ease, color 90ms, opacity 0s;}}",
      ]
    `)
  })

  it('moves to the end values when toggle() sets data-on', () => {
    // Stands in for a DOM element, which this test has no document to make.
    const attributes = new Set<string>()
    const button = {
      toggleAttribute(name: string, force?: boolean) {
        const next = force ?? !attributes.has(name)
        if (next) attributes.add(name)
        else attributes.delete(name)
        return next
      },
    }
    // region: on-toggle
    const panel = on('toggle', { opacity: 1 }, { duration: 200 })
    // the end values are under &[data-on]; toggle() sets and removes the attribute
    toggle(button) // flips it: data-on is set
    toggle(button, false) // data-on is removed
    // endregion: on-toggle
    expect(compile(panel)[1]).toBe('&[data-on]{opacity:1;}')
    expect(attributes.size).toBe(0)
  })

  it('starts an animation when the element comes into view', () => {
    // region: on-enter
    const card = on('enter', animation({ keyframes: fade, duration: 400, fill: 'both' }), {
      repeat: false,
    })
    // endregion: on-enter
    const rules = compile(card)
    expect(rules[1]).toContain('timeline-trigger:--fade-1acbpvw-enter view() entry 0% exit 100%;')
    expect(rules[1]).toContain('animation-trigger:--fade-1acbpvw-enter play-once;')
    expect(rules[2]).toBe(
      '@supports not (timeline-trigger: --x view()){&{animation-play-state:paused;animation-fill-mode:both;}}'
    )
    expect(rules[3]).toBe(
      '@supports not (timeline-trigger: --x view()){&[data-umber-in-view]{animation-play-state:running;}}'
    )
    expect(rules[4]).toBe(
      '@supports not (timeline-trigger: --x view()){@media (scripting: none){&{animation-play-state:running;}}}'
    )
  })
})

describe('the in-view observer, started by hand', () => {
  afterEach(() => vi.unstubAllGlobals())

  /** Stands in for a document with no stylesheet, which this test has none of. */
  const emptyDocument = () => ({ styleSheets: [], querySelectorAll: () => [] })

  it('is one for the page, stopped before it watches a document of your own', () => {
    const log: unknown[] = []
    const page = emptyDocument()
    const frameDocument = emptyDocument()
    const iframe = { contentDocument: frameDocument as unknown }
    vi.stubGlobal('document', page)
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        disconnect() {
          log.push('stopped')
        }
      }
    )
    vi.stubGlobal(
      'MutationObserver',
      class {
        observe(root: unknown) {
          log.push(root)
        }
        disconnect() {}
      }
    )
    // region: observe-in-view
    observeInView() // the observer of the page, where nothing has started it
    // The function it returns stops it for the whole page. A call while it runs returns the same one.
    observeInView()()
    // One root is watched at a time: with the page's observer stopped, a document of your own.
    const stopFrame = observeInView(iframe.contentDocument as Document)
    // endregion: observe-in-view
    stopFrame()
    expect(log).toEqual([page, 'stopped', frameDocument, 'stopped'])
  })

  it('throws where there is no document, as on a server', () => {
    expect(() => observeInView()).toThrow(ReferenceError)
  })
})

describe('reduced motion', () => {
  it('lands on the end state, or does nothing when asked', () => {
    // region: reduce
    const landed = animation({ keyframes: fade, duration: 400, fill: 'both' }) // reduce: 'end'
    const removed = animation({ keyframes: fade, duration: 400, iterations: 'infinite' })
    const alone = animation({ keyframes: fade, duration: 400, reduce: 'none' }) // no block
    // endregion: reduce
    expect(removed['@media (prefers-reduced-motion: reduce)']).toEqual({ animationName: 'none' })
    expect(Object.keys(landed)).toContain('@media (prefers-reduced-motion: reduce)')
    expect(Object.keys(alone)).not.toContain('@media (prefers-reduced-motion: reduce)')
    expect(compile(landed)[2]).toBe(
      '@media (prefers-reduced-motion: reduce){&{animation-duration:0s;animation-delay:0s;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;}}'
    )
  })
})

describe('stagger', () => {
  it('gives each child of a list its delay', () => {
    // region: stagger
    const delay = stagger({ step: 80 })
    ;[0, 1, 2, 3].map((index) => delay(index, 4)) // [0, 80, 160, 240]

    const fromCentre = stagger({ step: 80, from: 'center' })
    ;[0, 1, 2, 3, 4].map((index) => fromCentre(index, 5)) // [160, 80, 0, 80, 160]

    // In a style function over a list: the number is written in milliseconds.
    const item = ({ index, count }: { index: number; count: number }) => ({
      ...animation({ keyframes: fade, duration: 400, fill: 'both' }),
      animationDelay: stagger({ step: 80, startDelay: 100 })(index, count),
    })
    // endregion: stagger
    expect([0, 1, 2, 3].map((index) => delay(index, 4))).toEqual([0, 80, 160, 240])
    expect([0, 1, 2, 3, 4].map((index) => fromCentre(index, 5))).toEqual([160, 80, 0, 80, 160])
    expect(item({ index: 2, count: 4 }).animationDelay).toBe(260)
    expect(compile(item({ index: 2, count: 4 }))[1]).toContain('animation-delay:260ms;')
  })

  it('ripples across a grid and spreads along an easing', () => {
    // region: stagger-grid
    const ripple = stagger({ step: 100, grid: [3, 2], from: 'center' })
    ;[0, 1, 2, 3, 4, 5].map((index) => ripple(index, 6)) // the distance from the middle of the grid

    const eased = stagger({ step: 100, ease: easeInOut })
    ;[0, 1, 2, 3].map((index) => eased(index, 4)) // the first and the last keep their delay
    // endregion: stagger-grid
    const distances = [0, 1, 2, 3, 4, 5].map((index) => ripple(index, 6))
    expect(distances[0]).toBeCloseTo(111.803, 3)
    expect(distances[1]).toBe(50)
    const spread = [0, 1, 2, 3].map((index) => eased(index, 4))
    expect([spread[0], spread[3]]).toEqual([0, 300])
    expect(() => stagger({ step: 80 })(4, 4)).toThrow(RangeError)
  })
})

describe('calculation for JavaScript', () => {
  it('evaluates an easing and the timing of an animation', () => {
    // region: calculate
    evaluate(easeInOut, 0.5) // 0.5
    evaluate(spring({ stiffness: 170, damping: 26, mass: 1 }), 0.3) // the progress of the spring at 30%

    // Iteration 1 of a 1 s animation that alternates, 1.5 s in, is halfway back.
    progressAt({ duration: 1000, iterations: 2, direction: 'alternate', fill: 'forwards' }, 1500)
    // { iteration: 1, progress: 0.5, isBefore: false }
    progressAt({ duration: 1000, delay: 500 }, 200) // undefined: it does not apply yet
    // endregion: calculate
    expect(evaluate(easeInOut, 0.5)).toBe(0.5)
    expect(
      progressAt({ duration: 1000, iterations: 2, direction: 'alternate', fill: 'forwards' }, 1500)
    ).toEqual({ iteration: 1, progress: 0.5, isBefore: false })
    expect(progressAt({ duration: 1000, delay: 500 }, 200)).toBeUndefined()
  })

  it('mixes values and maps a range onto another', () => {
    // region: interpolate
    mix(0, 10, 0.25) // 2.5
    mix('0px 10px', '4px 20px', 0.5) // '2px 15px': the text around the numbers must match
    mix('#000000', '#ffffff', 0.5) // 'rgb(99, 99, 99)': colours mix in Oklab

    const opacity = interpolate([0, 100], [0, 1])
    opacity(50) // 0.5
    opacity(200) // 1: clamped to the ends unless { clamp: false }

    clamp(0, 1, 2) // 1
    progress(10, 20, 15) // 0.5
    wrap(0, 360, 370) // 10
    // endregion: interpolate
    expect(mix(0, 10, 0.25)).toBe(2.5)
    expect(mix('0px 10px', '4px 20px', 0.5)).toBe('2px 15px')
    expect(mix('#000000', '#ffffff', 0.5)).toBe('rgb(99, 99, 99)')
    expect(opacity(50)).toBe(0.5)
    expect(opacity(200)).toBe(1)
    expect([clamp(0, 1, 2), progress(10, 20, 15), wrap(0, 360, 370)]).toEqual([1, 0.5, 10])
    expect(() => mix('1px', '2em', 0.5)).toThrow(TypeError)
  })
})

describe('what a tool that writes this code can rely on', () => {
  it('keeps the label of keyframes in the name, before a hash with no dash', () => {
    // region: read-back
    const name = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'hero-in' })
    const label = name.slice(0, name.lastIndexOf('-')) // 'hero-in'
    // endregion: read-back
    expect(label).toBe('hero-in')
    expect(name).toMatch(/^hero-in-[a-z0-9]+$/)
  })
})
