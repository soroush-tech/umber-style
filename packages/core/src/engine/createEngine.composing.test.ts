// The paths a composing value takes through an engine, with a value of this file that is no part of any
// package: it adds a name to the `fontFamily` list that its element has.
import { createCache, createMemorySheet } from '../cache'
import { markValue, type CachePlugin, type StyleObject } from '../style'
import type { Cache, CacheOptions, ClassValue } from '../cacheTypes'
import type { StyleInput, StylerOptions } from '../types'
import { createEngine, createPluginEngine } from './createEngine'
import { createSheetEntry } from '../sheet'
import { createCssEntry } from './css'

/** A style that adds `name` to the `fontFamily` of its element, after the names it has. */
function add(name: string): StyleObject {
  const key = `--add-${name}`
  const value = markValue('add', { name }, undefined, {
    carry: ({ fontFamily }) => (fontFamily === undefined ? {} : { fontFamily }),
    finish: ({ [key]: _value, fontFamily, ...rest }) => ({
      ...rest,
      fontFamily: fontFamily === undefined ? name : `${String(fontFamily)}, ${name}`,
    }),
  })
  return { [key]: value as never }
}

const theme = { breakpoints: { md: 'T' } }

function setup(options: CacheOptions = {}) {
  const sheet = createMemorySheet()
  const cache = createCache({ prefix: 'c', hasDevChecks: false, ...options, sheet })
  const engine = createEngine(theme, { cache })
  const styler = (styles: readonly unknown[], own: StylerOptions = {}, inherited?: unknown) =>
    engine.createStyler(own, styles as StyleInput[], inherited as StyleInput[])
  return { sheet, cache, engine, styler }
}

/** The rules of each class in `classNames`, in order. */
const rulesOf = (cache: Cache, classNames: string) =>
  classNames.split(' ').map((name) => cache.getRules(name).join(''))

/** The text of the rule of the last class in `classNames`: the one that wins. */
const lastRule = (cache: Cache, classNames: string) => rulesOf(cache, classNames).at(-1)

const raw = (value: unknown) => value as ClassValue

describe('a composing value in one list', () => {
  it('is given the styles before it by the merge, in css(a, b), an entry and a sheet', () => {
    const { cache, engine } = setup()
    const sheet = engine.createSheet({ base: { fontFamily: 'A' }, more: add('b') as never })
    const listed = cache.css({ fontFamily: 'A' }, add('b') as never)
    expect([listed, rulesOf(cache, listed)]).toMatchInlineSnapshot(`
      [
        "c-1kvu23v",
        [
          "@layer c-components{.c-1kvu23v{font-family:A, b;}}",
        ],
      ]
    `)
    expect(createCssEntry(cache, [{ fontFamily: 'A' }, add('b')]).className).toBe(listed)
    expect(cache.css(sheet.base, sheet.more)).toBe(listed)
    const alone = sheet.more.className
    expect([alone, rulesOf(cache, alone)]).toMatchInlineSnapshot(`
      [
        "c-uzkv4o",
        [
          "@layer c-components{.c-uzkv4o{font-family:b;}}",
        ],
      ]
    `)
    expect((sheet.more as unknown as { styles: string }).styles).toMatchInlineSnapshot(
      `"font-family:b;"`
    )
  })

  it('takes each value in turn', () => {
    const { cache } = setup()
    const both = cache.css({ fontFamily: 'A' }, add('b') as never, add('c') as never)
    expect(rulesOf(cache, both)).toMatchInlineSnapshot(`
      [
        "@layer c-components{.c-1l5cga2{font-family:A, b, c;}}",
      ]
    `)
  })

  it('takes a value at the top level of a style and of its `web` part, not one in a nested block', () => {
    const { cache } = setup({ hasDevChecks: true })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(lastRule(cache, cache.css({ web: add('w') } as never))).toContain('font-family:w;')
    expect(warn).not.toHaveBeenCalled()
    const nested = cache.css({ top: 0, '&:hover': add('n') } as never)
    expect(lastRule(cache, nested)).not.toContain('font-family')
    expect(warn.mock.calls.flat().join(' ')).toContain('a composing value under "--add-n"')
  })

  it('does not remember a merge of class names that carries, so that each element is given its own', () => {
    const { cache, styler } = setup()
    const passed = `${cache.css(add('b') as never)} ${cache.css({ top: 0 })}`
    cache.css(...passed.split(' '))
    for (const font of ['A', 'B']) {
      const made = styler([{ fontFamily: font }])
      expect(lastRule(cache, made.getClassName({}, passed))).toContain(`font-family:${font}, b;`)
    }
  })

  it('is read back from a class name, and composes again with the same names', () => {
    const { cache } = setup()
    const base = cache.css({ fontFamily: 'A' })
    const more = cache.css(add('b') as never)
    const joined = cache.css(base, more)
    expect([more, joined, rulesOf(cache, joined)]).toMatchInlineSnapshot(`
      [
        "c-uzkv4o",
        "c-1kvu23v",
        [
          "@layer c-components{.c-1kvu23v{font-family:A, b;}}",
        ],
      ]
    `)
    expect(cache.css(base, more)).toBe(joined)
  })

  it('has a class of its own beside a plain style of the same rules', () => {
    const { cache } = setup()
    const composed = cache.css(add('b') as never)
    const plain = cache.css({ fontFamily: 'b' })
    expect(plain).not.toBe(composed)
    expect(cache.css(plain)).toBe(plain)
  })

  it('writes what it is compiled to, and checks that, with the development checks', () => {
    const { cache } = setup({ hasDevChecks: true })
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const joined = cache.css({ fontFamily: 'A' }, add('b') as never)
    expect(lastRule(cache, joined)).toContain('font-family:A, b;')
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('a composing value in a styled component', () => {
  it('in a props style is given what the fixed base holds', () => {
    const { cache, styler } = setup()
    const made = styler([{ fontFamily: 'A' }, ({ on }: { on?: boolean }) => on && add('b')])
    const off = made.getClassName({})
    const on = made.getClassName({ on: true })
    expect([off, on, rulesOf(cache, on)]).toMatchInlineSnapshot(`
      [
        "c-13vhhn1",
        "c-13vhhn1 c-webniz",
        [
          "@layer c-components{.c-13vhhn1{font-family:A;}}",
          "@layer c-components{.c-webniz{font-family:A, b;}}",
        ],
      ]
    `)
  })

  it('is given what an earlier class of the element composed, not the value before it', () => {
    const { cache, styler } = setup()
    const made = styler([
      { fontFamily: 'A' },
      add('b'),
      ({ on }: { on?: boolean }) => on && add('c'),
    ])
    expect(lastRule(cache, made.getClassName({ on: true }))).toContain('font-family:A, b, c;')
    expect(lastRule(cache, made.getClassName({ on: true }, raw(add('d'))))).toContain(
      'font-family:A, b, c, d;'
    )
  })

  it('in a props style is given the same with the input memo and the style memo', () => {
    const plain = setup()
    const memo = setup({ hasStyleMemo: true })
    const styles = [{ fontFamily: 'A' }, ({ name }: { name: string }) => add(name)]
    const off = plain.styler(styles)
    const on = memo.styler(styles, { inputMemo: true })
    for (const name of ['b', 'c', 'b', 'c', 'c']) {
      expect(on.getClassName({ name })).toBe(off.getClassName({ name }))
    }
    expect(memo.sheet.rules).toEqual(plain.sheet.rules)
  })

  it('is given what each element has with the style memo too, from the same style', () => {
    const { cache, styler } = setup({ hasStyleMemo: true })
    const plain = styler([{ fontFamily: 'A' }])
    for (const font of ['A', 'B', 'C']) {
      const made = styler([{ fontFamily: font }])
      for (let time = 0; time < 3; time++) {
        expect(lastRule(cache, made.getClassName({}, raw(add('z'))))).toContain(`:${font}, z;`)
      }
    }
    for (let time = 0; time < 3; time++) {
      expect(lastRule(cache, plain.getClassName({}, raw({ top: 0 })))).toContain('{top:0;}')
      expect(cache.css(add('z') as never)).toBe(cache.css(add('z') as never))
    }
    expect(lastRule(cache, plain.getClassName({}, raw(add('z'))))).toContain(':A, z;')
  })

  it('in `style` is given the value of the component: an object, a sheet entry, a list', () => {
    const { cache, engine, styler } = setup()
    const made = styler([{ fontFamily: 'A' }], { name: 'Box' })
    const sheet = engine.createSheet({ more: add('b') as never, top: { top: 0 } })
    const object = made.getClassName({}, raw(add('b')))
    expect([object, rulesOf(cache, object)]).toMatchInlineSnapshot(`
      [
        "c-box-root-13vhhn1 c-box-root-1ajtjs0",
        [
          "@layer c-components{.c-box-root-13vhhn1{font-family:A;}}",
          "@layer c-overrides{.c-box-root-1ajtjs0{font-family:A, b;}}",
        ],
      ]
    `)
    expect(made.getClassName({}, sheet.more)).toBe(object)
    const listed = made.getClassName({}, [sheet.top, sheet.more])
    expect([listed, rulesOf(cache, listed)]).toMatchInlineSnapshot(`
      [
        "c-box-root-13vhhn1 c-box-root-1p6ba9o",
        [
          "@layer c-components{.c-box-root-13vhhn1{font-family:A;}}",
          "@layer c-overrides{.c-box-root-1p6ba9o{top:0;font-family:A, b;}}",
        ],
      ]
    `)
    expect(made.getClassName({}, raw([[add('b')]]))).toBe(object)
  })

  it('leaves a sheet entry its shared class when nothing is composed, and takes a name as it is', () => {
    const { engine, styler } = setup()
    const made = styler([{ fontFamily: 'A' }])
    add('b')
    const sheet = engine.createSheet({ top: { top: 0 } })
    const own = made.getClassName({})
    expect([own, made.getClassName({}, sheet.top)]).toMatchInlineSnapshot(`
      [
        "c-13vhhn1",
        "c-13vhhn1 c-butawc",
      ]
    `)
    expect(made.getClassName({}, 'other')).toBe(`${own} other`)
    const named = createSheetEntry('other')
    expect(made.getClassName({}, named)).toBe(`${own} other`)
  })

  it('brings nothing for a value with no carry', () => {
    const { cache, engine, styler } = setup()
    const finished = markValue('last', {}, undefined, {
      finish: ({ '--last': _value, ...rest }) => ({ ...rest, order: 1 }),
    })
    const sheet = engine.createSheet({ last: { '--last': finished } as never })
    const made = styler([{ fontFamily: 'A' }])
    const given = made.getClassName({}, sheet.last)
    expect(given).toBe(`${made.getClassName({})} ${given.split(' ')[1]}`)
    expect(lastRule(cache, given)).toContain('order:1;')
    const object = made.getClassName({}, raw({ '--last': finished, top: 0 }))
    expect(lastRule(cache, object)).toContain('top:0;order:1;')
  })

  it('brings the value of a component that has a `carry` alone, under no key that is written', () => {
    const { cache, styler } = setup()
    const keep = markValue('keep', {}, undefined, {
      carry: ({ fontFamily }) => ({ '--kept': String(fontFamily) }),
    })
    const last = markValue('last', {}, undefined, { finish: (merged) => merged })
    const given = styler([{ fontFamily: 'A' }]).getClassName(
      {},
      raw({ '--keep': keep, '--last': last, top: 0 })
    )
    expect(lastRule(cache, given)).toContain('--kept:A;top:0;')
  })

  it('in a held `style` is given the value, and the class is let go with its holder', async () => {
    vi.useFakeTimers()
    const { cache, styler } = setup()
    const made = styler([{ fontFamily: 'A' }])
    const held = made.getHeldClass({}, raw(add('b')))
    expect(held.className).toBe(made.getClassName({}, raw(add('b'))))
    const other = made.getHeldClass({}, raw(add('c')))
    const release = other.hold?.()
    expect(lastRule(cache, other.className)).toContain('font-family:A, c;')
    release?.()
    vi.runAllTimers()
    expect(lastRule(cache, other.className)).toBe('')
    vi.useRealTimers()
  })

  it('over a styled component is given what the wrapped component holds', () => {
    const { cache, styler } = setup()
    const inner = styler([{ fontFamily: 'A' }], { name: 'Inner' })
    const fixed = styler([add('b')], { name: 'Outer' }, inner.styles)
    const still = fixed.getClassName({})
    expect([still, rulesOf(cache, still)]).toMatchInlineSnapshot(`
      [
        "c-outer-root-1kvu23v",
        [
          "@layer c-components{.c-outer-root-1kvu23v{font-family:A, b;}}",
        ],
      ]
    `)
    const dynamic = styler(
      [({ on }: { on?: boolean }) => on && add('b')],
      { name: 'Live' },
      inner.styles
    )
    const live = dynamic.getClassName({ on: true })
    expect([live, rulesOf(cache, live)]).toMatchInlineSnapshot(`
      [
        "c-inner-root-13vhhn1 c-live-root-13vhhn1 c-live-root-ll7evb",
        [
          "@layer c-components{.c-inner-root-13vhhn1{font-family:A;}}",
          "@layer c-components{.c-live-root-13vhhn1{font-family:A;}}",
          "@layer c-components{.c-live-root-ll7evb{font-family:A, b;}}",
        ],
      ]
    `)
  })

  it('is given an engine class passed on as `className`', () => {
    const { cache, styler } = setup()
    const made = styler([{ fontFamily: 'A' }])
    const passed = cache.css(add('b') as never)
    const given = made.getClassName({}, passed)
    expect([passed, given, rulesOf(cache, given)]).toMatchInlineSnapshot(`
      [
        "c-uzkv4o",
        "c-13vhhn1 c-1ajtjs0",
        [
          "@layer c-components{.c-13vhhn1{font-family:A;}}",
          "@layer c-overrides{.c-1ajtjs0{font-family:A, b;}}",
        ],
      ]
    `)
    expect(made.getClassName({}, passed)).toBe(given)
  })

  it('is given the result of a function for the props and the theme view of the render', () => {
    const { cache, engine, styler } = setup()
    const made = styler([
      ({ theme: { breakpoints } }: { theme: typeof theme }) => ({ fontFamily: breakpoints.md }),
      ({ font }: { font?: string }) => font !== undefined && { fontFamily: font },
    ])
    const read = (props: object, view?: object) =>
      lastRule(cache, made.getClassName(props as never, raw(add('b')), view as never))
    expect(read({})).toContain('font-family:T, b;')
    expect(read({ font: 'P' })).toContain('font-family:P, b;')
    expect(read({}, engine.createThemeView({ breakpoints: { md: 'V' } }))).toContain(
      'font-family:V, b;'
    )
  })

  it('composes in the cache of the engine that renders it', () => {
    const { cache, engine } = setup()
    const sheet = engine.createSheet({ more: add('b') as never })
    const other = createCache({ prefix: 'o', sheet: createMemorySheet(), hasDevChecks: false })
    const local = engine.withCache(other)
    const made = local.createStyler({}, [{ fontFamily: 'A' }])
    const given = made.getClassName({}, sheet.more)
    expect([given, rulesOf(other, given)]).toMatchInlineSnapshot(`
      [
        "o-13vhhn1 o-1ajtjs0",
        [
          "@layer o-components{.o-13vhhn1{font-family:A;}}",
          "@layer o-overrides{.o-1ajtjs0{font-family:A, b;}}",
        ],
      ]
    `)
    expect(cache.extract().css).toBe('')
  })

  it.each([true, false])(
    'gives the same classes and the same text on each cache (hasLayers: %s)',
    (hasLayers) => {
      const run = () => {
        const { sheet, cache, styler } = setup({ hasLayers })
        const made = styler([{ fontFamily: 'A' }, ({ on }: { on?: boolean }) => on && add('b')])
        const classes = [
          made.getClassName({ on: true }),
          made.getClassName({ on: true }, raw(add('c'))),
          made.getHeldClass({}, raw(add('c'))).className,
          cache.css({ fontFamily: 'A' }, add('b') as never),
        ]
        return { classes, rules: [...sheet.rules], last: lastRule(cache, classes[1]) }
      }
      const first = run()
      expect(run()).toEqual(first)
      expect(first.last).toContain('font-family:A, b, c;')
    }
  )
})

describe('a composing value over a base that a plugin gives', () => {
  /** A plugin that gives `baseClass` as `@umber-style/compiler` does: no rule is written for it, and its style is made when it is first read. */
  function createKnown(baseClass: string, propsFrom: number): CachePlugin {
    return {
      name: 'known',
      declaration: () => undefined,
      findBase: ({ cache, makeBase }) => {
        const registered = cache.registered as Map<string, StyleObject>
        cache.insertOnce(baseClass, [])
        const later: StyleObject = new Proxy<StyleObject>(
          {},
          {
            get: (style, key) => Reflect.get(fill(style), key),
            has: (style, key) => Reflect.has(fill(style), key),
            ownKeys: (style) => Reflect.ownKeys(fill(style)),
            getOwnPropertyDescriptor: (style, key) =>
              Reflect.getOwnPropertyDescriptor(fill(style), key),
          }
        )
        const fill = (style: StyleObject) => {
          if (Object.keys(style).length > 0) return style
          registered.delete(baseClass)
          return Object.assign(style, registered.get(makeBase(propsFrom)))
        }
        registered.set(baseClass, later)
        return { baseClass, leading: baseClass, propsFrom }
      },
    }
  }

  it('gives the same class and the same rule as over the base that the engine makes', () => {
    const styles = [
      { fontFamily: 'A', top: 0 },
      ({ on }: { on?: boolean }) => on && add('b'),
    ] as StyleInput[]
    const render = (plugins: CachePlugin[]) => {
      const engine = createPluginEngine<typeof theme>({ prefix: 'c', hasDevChecks: false }, plugins)
      engine.setTheme(theme)
      const made = engine.createStyler({ name: 'Box' }, styles)
      const on = made.getClassName({ on: true })
      const given = made.getClassName({}, raw(add('d')))
      return {
        on,
        given,
        rules: [lastRule(engine.cache, on), lastRule(engine.cache, given)],
      }
    }
    document.head.innerHTML = ''
    const made = render([])
    document.head.innerHTML = ''
    const known = render([createKnown(made.on.split(' ')[0], 2)])
    expect(known).toEqual(made)
    expect(made.rules[0]).toContain('font-family:A, b;')
    expect(made.rules[1]).toContain('font-family:A, d;')
  })
})
