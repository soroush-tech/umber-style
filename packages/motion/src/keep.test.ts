import {
  createCache,
  createEngine,
  createMemorySheet,
  type ClassValue,
  type StyleInput,
  type StylerOptions,
  type WebStyleObject,
} from '@umber-style/core'
import { animation } from './animation'
import { transition, transitions } from './transition'
import { on } from './trigger'

const REDUCE = '@media (prefers-reduced-motion: reduce)'
const MOVE = '@media (prefers-reduced-motion: no-preference)'
const WIDE = '@media (min-width: 600px)'

/** An engine with layers, as an app has by default: what is given as `style` is then a class of its own. */
function setup(hasLayers = true) {
  const sheet = createMemorySheet()
  const cache = createCache({ hasLayers, hasDevChecks: false, prefix: 'm', sheet })
  const engine = createEngine({}, { cache })
  const styler = (styles: readonly unknown[], own: StylerOptions = {}, inherited?: unknown) =>
    engine.createStyler(own, styles as StyleInput[], inherited as StyleInput[])
  /** The rules of the last class in `classNames`, without their layer, with its name written as `&`. */
  const last = (classNames: string) =>
    cache
      .getRules(classNames.split(' ').at(-1)!)
      .map((rule) => rule.replace(/^@layer [\w-]+\{(.*)\}$/, '$1').replace(/\.m-[\w-]+/g, '&'))
  return { sheet, cache, engine, styler, last }
}

/** The rules of the class that a styled component with the styles `base` makes for `given` as `style`. */
function styled(base: object, given: object): string[] {
  const { styler, last } = setup()
  return last(styler([base]).getClassName({}, given as ClassValue))
}

/** The rules of one style compiled by itself. */
function compile(style: object): string[] {
  const { cache, last } = setup()
  return last(cache.css(style as never))
}

/** The hover of the tests with `keep`, typed loosely so that what is refused can be given too. */
const hover = (keep: unknown) =>
  on('hover', { opacity: 0.4 }, { duration: 400, keep: keep as true })

const base: WebStyleObject = { transition: 'color 1s' }

let warn: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development')
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  warn.mockRestore()
})

describe('on() without keep', () => {
  it('writes its transition as before', () => {
    expect(on('hover', { opacity: 0.4 }, { duration: 400 })).toEqual({
      transition: 'opacity 400ms ease',
      '@state hovered': { opacity: 0.4 },
      '@media (prefers-reduced-motion: reduce) ': { transition: 'none' },
    })
    expect(on('hover', { opacity: 0.4 }, { duration: 400, keep: undefined as never })).toEqual(
      on('hover', { opacity: 0.4 }, { duration: 400 })
    )
  })

  it('replaces the transition of a component in `style`, as before', () => {
    expect(styled(base, on('hover', { opacity: 0.4 }, { duration: 400 }))).toEqual([
      '&{transition:opacity 400ms ease;}',
      '&:hover{opacity:0.4;}',
      `${REDUCE}{&{transition:none;}}`,
    ])
  })
})

describe('the four cases of the studio', () => {
  it('1: the component changes its list in a state and at a screen size', () => {
    const component = {
      transition: 'color 1s',
      '&:hover': { transition: 'color 2s' },
      [WIDE]: { transition: 'color 3s' },
    }
    expect(styled(component, hover(true))).toEqual([
      '&{transition:color 1s, opacity 400ms ease;}',
      `${REDUCE}{&{transition:color 1s, opacity 0s;}}`,
      '&:hover{transition:color 2s, opacity 400ms ease;}',
      `${REDUCE}{&:hover{transition:color 2s, opacity 0s;}}`,
      `${WIDE}{&{transition:color 3s, opacity 400ms ease;}}`,
      `${WIDE}{${REDUCE}{&{transition:color 3s, opacity 0s;}}}`,
      '&:hover{opacity:0.4;}',
    ])
  })

  it('2: a plain transition in the same object, before or after', () => {
    const expected = [
      '&{transition:color .2s, opacity 400ms ease;}',
      `${REDUCE}{&{transition:color .2s, opacity 0s;}}`,
      '&:hover{opacity:0.4;}',
    ]
    expect(compile({ transition: 'color .2s', ...hover(true) })).toEqual(expected)
    expect(compile({ ...hover(true), transition: 'color .2s' })).toEqual(expected)
  })

  it('3: warns for a name that is not held, and not for a class compiled by itself', () => {
    const { cache, styler, last } = setup()
    const given = hover(['colour'])
    cache.css(given as never)
    cache.css(on('hover', { opacity: 1 }, { duration: 1, keep: true }) as never)
    expect(warn).not.toHaveBeenCalled()
    expect(last(styler([base]).getClassName({}, given as never))[0]).toBe(
      '&{transition:opacity 400ms ease;}'
    )
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('"colour"')
    styler([{ color: 'red' }]).getClassName({}, hover(['margin']) as never)
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('4: a browser item with allow-discrete passes through', () => {
    const item = 'display 0.25s ease 0s allow-discrete'
    expect(styled(base, hover([item]))[0]).toBe(`&{transition:${item}, opacity 400ms ease;}`)
    expect(styled({ transition: item }, hover(['display']))[0]).toBe(
      `&{transition:${item}, opacity 400ms ease;}`
    )
  })
})

describe('keep: what is kept', () => {
  const two = { transition: 'color 1s, background-color 0.25s cubic-bezier(0, 0, 1, 1) 10ms' }

  it('keeps the properties of a list, and drops the others', () => {
    expect(styled(two, hover(['backgroundColor']))[0]).toBe(
      '&{transition:background-color 0.25s cubic-bezier(0, 0, 1, 1) 10ms, opacity 400ms ease;}'
    )
    expect(styled(two, hover([]))[0]).toBe('&{transition:opacity 400ms ease;}')
  })

  it('lists a property of both once, with the timing of on()', () => {
    expect(styled({ transition: 'opacity 2s, color 1s' }, hover(true))[0]).toBe(
      '&{transition:color 1s, opacity 400ms ease;}'
    )
  })

  it('takes a property from `all`', () => {
    expect(styled({ transition: '2s linear' }, hover(['color']))[0]).toBe(
      '&{transition:color 2s linear, opacity 400ms ease;}'
    )
    expect(styled({ transition: 'all 2s' }, hover(['color']))[0]).toBe(
      '&{transition:color 2s, opacity 400ms ease;}'
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it('keeps a custom property list, drops none and keeps !important', () => {
    expect(styled({ transition: 'var(--fade)' }, hover(true))[0]).toBe(
      '&{transition:var(--fade), opacity 400ms ease;}'
    )
    expect(styled({ transition: 'none' }, hover(true))[0]).toBe('&{transition:opacity 400ms ease;}')
    expect(styled({ transition: 'color 1s !important' }, hover(true))[0]).toBe(
      '&{transition:color 1s, opacity 400ms ease !important;}'
    )
  })

  it.each(['', '   ', ',', ' , '])('keeps nothing of the list %j', (list) => {
    expect(styled({ transition: list }, hover(true))[0]).toBe('&{transition:opacity 400ms ease;}')
  })

  it('drops a trailing comma, and cuts at no comma in parentheses', () => {
    const list = 'color 1s steps(4, end), left 2s cubic-bezier(0, 0, 1, 1),'
    expect(styled({ transition: list }, hover(true))[0]).toBe(
      '&{transition:color 1s steps(4, end), left 2s cubic-bezier(0, 0, 1, 1), opacity 400ms ease;}'
    )
  })

  it.each(['color 1s!important', 'color 1s   !  IMPORTANT  ', 'color 1s\n!\timportant'])(
    'reads !important of %j',
    (list) => {
      expect(styled({ transition: list }, hover(true))[0]).toBe(
        '&{transition:color 1s, opacity 400ms ease !important;}'
      )
    }
  )

  it('keeps what transition(), transitions() and on() return', () => {
    const fade = transition({ property: 'background-color', duration: 250 })
    const move = transition({ property: 'transform', duration: 100 })
    expect(styled(two, hover([transitions([fade, move])]))[0]).toBe(
      '&{transition:background-color 250ms ease, transform 100ms ease, opacity 400ms ease;}'
    )
    const focus = on('focus', { color: 'red' }, { duration: 200 })
    const active = on('active', { scale: '0.9' }, { duration: 80, reduce: 'none' })
    const toggled = on('toggle', { top: 0 }, { duration: 90, keep: true })
    const rules = styled(
      { transition: 'left 1s', [REDUCE]: { transition: 'none' } },
      {
        ...hover([focus, active, toggled, fade]),
      }
    )
    expect(rules.slice(0, 2)).toEqual([
      '&{transition:color 200ms ease, scale 80ms ease, top 90ms ease, background-color 250ms ease, opacity 400ms ease;}',
      `${REDUCE}{&{transition:color 0s, scale 80ms ease, top 0s, opacity 0s;}}`,
    ])
  })

  it('refuses what is not a transition, and on(enter)', () => {
    const fade = animation({ keyframes: 'fade', duration: 1 })
    expect(() => hover([on('enter', fade)])).toThrow(TypeError)
    expect(() => hover([{}])).toThrow(TypeError)
    expect(() => hover([1])).toThrow(TypeError)
    expect(() => hover('color')).toThrow(TypeError)
    expect(() => on('enter', fade, { keep: true } as never)).toThrow(/keep/)
  })
})

describe('keep: reduced motion', () => {
  it('writes the reduced list of the component, then 0s', () => {
    expect(
      styled({ transition: 'color 1s', [REDUCE]: { transition: 'color .1s' } }, hover(true))
    ).toEqual([
      '&{transition:color 1s, opacity 400ms ease;}',
      `${REDUCE}{&{transition:color .1s, opacity 0s;}}`,
      '&:hover{opacity:0.4;}',
    ])
  })

  it('lets the reduced rule of the component win over a copied timing', () => {
    const component = { transition: 'color 1s', [REDUCE]: { transition: 'none' } }
    expect(styled(component, hover(['color', 'left 1s', transition({ duration: 5 })]))[1]).toBe(
      `${REDUCE}{&{transition:opacity 0s;}}`
    )
  })

  it('gives a screen size the reduced rule of the component', () => {
    const component = {
      transition: 'color 1s',
      [REDUCE]: { transition: 'none' },
      [WIDE]: { transition: 'color 3s' },
    }
    expect(styled(component, hover(true))).toContain(
      `${WIDE}{${REDUCE}{&{transition:opacity 0s;}}}`
    )
  })

  it('writes under no-preference only where no list is held', () => {
    expect(compile(hover(true))).toEqual([
      `${MOVE}{&{transition:opacity 400ms ease;}}`,
      '&:hover{opacity:0.4;}',
    ])
  })

  it('turns off what a kept on() turns off, beside one that keeps running', () => {
    const soft = on('focus', { color: 'red' }, { duration: 200 })
    const still = on('hover', { opacity: 0.4 }, { duration: 400, keep: [soft], reduce: 'none' })
    expect(styled(base, still)[1]).toBe(`${REDUCE}{&{transition:color 0s, opacity 400ms ease;}}`)
    expect(compile(still).slice(0, 2)).toEqual([
      '&{transition:opacity 400ms ease;}',
      `${MOVE}{&{transition:color 200ms ease, opacity 400ms ease;}}`,
    ])
  })

  it('leaves reduce: none running', () => {
    const still = on('hover', { opacity: 0.4 }, { duration: 400, keep: true, reduce: 'none' })
    expect(compile(still)).toEqual(['&{transition:opacity 400ms ease;}', '&:hover{opacity:0.4;}'])
    expect(styled(base, still)).toEqual([
      '&{transition:color 1s, opacity 400ms ease;}',
      '&:hover{opacity:0.4;}',
    ])
    const press = on('active', { scale: '0.9' }, { duration: 80, keep: true })
    expect(compile({ ...still, ...press }).slice(0, 2)).toEqual([
      '&{transition:opacity 400ms ease;}',
      `${MOVE}{&{transition:opacity 400ms ease, scale 80ms ease;}}`,
    ])
  })
})

describe('keep: two states', () => {
  const soft = on('hover', { opacity: 0.8 }, { duration: 200, keep: true })
  const press = on('active', { opacity: 0.4 }, { duration: 80, keep: true })

  it('gives rest the timing of the weakest state, and each state its own', () => {
    const rules = styled(base, { ...soft, ...press })
    expect(rules).toEqual([
      '&{transition:color 1s, opacity 200ms ease;}',
      `${REDUCE}{&{transition:color 1s, opacity 0s;}}`,
      '&:hover{opacity:0.8;}',
      '&:active{opacity:0.4;transition:color 1s, opacity 80ms ease;}',
      `${REDUCE}{&:active{transition:color 1s, opacity 0s;}}`,
    ])
    expect(styled(base, { ...press, ...soft })[0]).toBe(rules[0])
  })

  it('writes the list of each screen size in the state that has its own timing', () => {
    const component = { transition: 'color 1s', [WIDE]: { transition: 'color 3s' } }
    expect(styled(component, { ...soft, ...press })).toContain(
      `${WIDE}{&:active{transition:color 3s, opacity 80ms ease;}}`
    )
  })

  it('uses the block of the component for a state that it has a list for', () => {
    const component = { transition: 'color 1s', '&:active': { transition: 'color 9s' } }
    const rules = styled(component, { ...soft, ...press })
    expect(rules).toContain('&:active{transition:color 9s, opacity 80ms ease;}')
    expect(rules).toContain('&:active{opacity:0.4;}')
  })

  it('has its own timing under no-preference where no list is held', () => {
    expect(compile({ ...soft, ...press })).toContain(
      `${MOVE}{&:active{transition:opacity 80ms ease;}}`
    )
  })

  it('has one list for two different properties, and for toggle', () => {
    const flip = on('toggle', { top: 0 }, { duration: 90, keep: true })
    expect(styled(base, { ...soft, ...flip })[0]).toBe(
      '&{transition:color 1s, opacity 200ms ease, top 90ms ease;}'
    )
  })

  it('keeps the plain transition of an on() without keep', () => {
    const plain = on('hover', { opacity: 0.8 }, { duration: 200 })
    const flip = on('toggle', { top: 0 }, { duration: 90, keep: true })
    expect(compile({ ...plain, ...flip }).slice(0, 2)).toEqual([
      '&{transition:opacity 200ms ease, top 90ms ease;}',
      expect.any(String),
    ])
  })

  it('keeps a transitions() list written in the same object', () => {
    const list = transitions([transition({ property: 'left', duration: 1 })])
    expect(compile({ ...soft, ...press, ...list })[0]).toBe(
      '&{transition:left 1ms ease, opacity 200ms ease;}'
    )
  })
})

describe('keep: the ways into an engine', () => {
  it('in a props style over a fixed base', () => {
    const { styler, last } = setup()
    const made = styler([base, ({ isLive }: { isLive?: boolean }) => isLive && hover(true)])
    expect(last(made.getClassName({ isLive: true } as never))[0]).toBe(
      '&{transition:color 1s, opacity 400ms ease;}'
    )
  })

  it('over a styled component, and again over that class', () => {
    const { styler, last } = setup()
    const inner = styler([base])
    const outer = styler([hover(true)], {}, inner.styles)
    expect(last(outer.getClassName({}))[0]).toBe('&{transition:color 1s, opacity 400ms ease;}')
    const press = on('active', { scale: '0.9' }, { duration: 80, keep: true })
    const again = outer.getClassName({}, press as never)
    expect(last(again)[0]).toBe('&{transition:color 1s, opacity 400ms ease, scale 80ms ease;}')
  })

  it('in a sheet entry given as `style`', () => {
    const { engine, styler, last } = setup()
    const sheet = engine.createSheet({ soft: hover(true) as never })
    expect(last(styler([base]).getClassName({}, sheet.soft))[0]).toBe(
      '&{transition:color 1s, opacity 400ms ease;}'
    )
  })

  it('does not compose in a nested block: the values are reported and no list is written', () => {
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'm', hasDevChecks: true, sheet })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    cache.css({ top: 0, '&:hover': hover(true) } as never)
    expect(sheet.rules.join('')).not.toContain('transition')
    expect(warn.mock.calls.flat().join(' ')).toContain('a composing value')
    vi.restoreAllMocks()
  })

  it('on a className of the engine', () => {
    const { cache, styler, last } = setup()
    const passed = cache.css(hover(true) as never)
    expect(last(styler([base]).getClassName({}, passed))[0]).toBe(
      '&{transition:color 1s, opacity 400ms ease;}'
    )
  })

  it('leaves the blocks of other elements alone', () => {
    const component = {
      transition: 'color 1s',
      '& .icon': { transition: 'left 1s' },
      '&::before': { transition: 'left 1s' },
      '& > span, &:focus': { transition: 'left 1s' },
      '[dir=rtl] &:has(> a)': { transition: 'left 1s' },
      ':focus': { transition: 'left 1s' },
    }
    const { styler, last } = setup()
    const rules = last(styler([component, hover(true)]).getClassName({}))
    expect(rules.filter((rule) => rule.includes('opacity 400ms'))).toHaveLength(3)
  })

  it('warns for longhands, in the style and under it', () => {
    compile({ transitionDuration: '1s', ...hover(true) })
    styled({ '&:hover': { transitionProperty: 'color' } }, hover(true))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('longhand')
  })

  it('over an element that has no style yet', () => {
    const { styler, last } = setup()
    const made = styler([() => hover(['color'])])
    expect(last(made.getClassName({}))[0]).toBe(`${MOVE}{&{transition:opacity 400ms ease;}}`)
    expect(warn).not.toHaveBeenCalled()
  })

  it('reads a style that has no prototype', () => {
    const block = Object.assign(Object.create(null) as object, { transition: 'left 1s' })
    expect(compile({ '&:focus': block, ...hover(true) })).toContain(
      '&:focus{transition:left 1s, opacity 400ms ease;}'
    )
  })

  it('says nothing where there is no process', () => {
    const { cache } = setup()
    const given = { transitionDelay: '1s', ...hover(['absent']) }
    vi.stubGlobal('process', undefined)
    try {
      cache.css(given as never)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(warn).not.toHaveBeenCalled()
  })

  it('says nothing in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    styled(base, { transitionDelay: '1s', ...hover(['nothing']) })
    expect(warn).not.toHaveBeenCalled()
  })

  it('with no layers, where `style` and the component are one class', () => {
    const { styler, last } = setup(false)
    const made = styler([{ ...base, color: 'red' }])
    expect(last(made.getClassName({}, hover(true) as never))[0]).toBe(
      '&{transition:color 1s, opacity 400ms ease;color:red;}'
    )
  })

  it('gives the same classes and text on two caches', () => {
    const run = () => {
      const { sheet, styler } = setup()
      const made = styler([base])
      const classes = made.getClassName({}, hover(true) as never)
      return { classes, rules: [...sheet.rules] }
    }
    expect(run()).toEqual(run())
  })
})

describe('keep: on React Native', () => {
  /** A result as React Native merges it: its `native` part over the rest, the composing value left out. */
  function readNative(result: object): Record<string, unknown> {
    const { native, ...rest } = result as Record<string, unknown>
    const shared = Object.entries(rest).filter(([key]) => !key.startsWith('--'))
    return Object.fromEntries([...shared, ...Object.entries(native as object)])
  }

  it.each(['end', 'none'] as const)('has the transition of no keep, with reduce: %s', (reduce) => {
    const values = { opacity: 0.4, backgroundColor: 'red' }
    const options = { duration: 400, delay: 10, reduce }
    const kept = on('hover', values, { ...options, keep: true })
    const plain = on('hover', values, options)
    expect(readNative(kept)).toStrictEqual(plain)
  })

  it('adds nothing to the web: the class and its rules are pinned', () => {
    const { styler, last } = setup()
    const classes = styler([base]).getClassName({}, hover(true) as never)
    expect(classes).toBe('m-1d12jg7 m-qqwwn0')
    expect(last(classes)).toEqual([
      '&{transition:color 1s, opacity 400ms ease;}',
      `${REDUCE}{&{transition:color 1s, opacity 0s;}}`,
      '&:hover{opacity:0.4;}',
    ])
  })

  it('writes no rule for the native part in a nested block either', () => {
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'm', hasDevChecks: false, sheet })
    cache.css({ top: 0, '&:hover': hover(true) } as never)
    expect(sheet.rules.join('')).not.toContain('native')
    expect(sheet.rules.join('')).not.toContain('transition')
  })
})
