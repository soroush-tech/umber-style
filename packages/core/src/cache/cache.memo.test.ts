// @vitest-environment node
import { alpha, createSchemeKey, createThemeNameKey, type ThemeSetScope } from '../style'
import { createCache } from './cache'
import { createMemorySheet } from './sheets'
import { type Cache, type CacheOptions, type ClassValue } from '../cacheTypes'
import * as contentMemo from './contentMemo'
import { createEngine } from '../engine'
import { extractPageStyles } from '../server'
import { createLiveValue } from '../theme/liveValue'
import { mergeStyles, type StyleObject } from '../style/mergeStyles'

vi.mock('./contentMemo', { spy: true })

/** A style written as the inputs are, past what the style types take. */
const raw = (style: object) => style as ClassValue

/** Two caches of the same options over sheets of their own: the memo off (as before), and on. */
function createPair(options: CacheOptions = {}) {
  const make = (hasStyleMemo: boolean) => {
    const sheet = createMemorySheet()
    return { sheet, cache: createCache({ prefix: 'm', ...options, sheet, hasStyleMemo }) }
  }
  return { off: make(false), on: make(true) }
}

/** What a cache holds: its rules, each registered class with its style, and its CSS. */
function readState({ cache, sheet }: { cache: Cache; sheet: { rules: readonly string[] } }) {
  return {
    rules: [...sheet.rules],
    registered: [...cache.registered.entries()],
    extract: cache.extract(),
    page: cache.extractPage([...cache.registered.keys()]).css,
  }
}

/** Runs `calls` on both caches of a pair: each call gives the same class on both, and both end alike. */
function expectSame(pair: ReturnType<typeof createPair>, calls: ((cache: Cache) => unknown)[]) {
  for (const call of calls) expect(call(pair.on.cache)).toEqual(call(pair.off.cache))
  expect(readState(pair.on)).toEqual(readState(pair.off))
}

/** The calls of `styles`, each made twice in a new object, then once more as the same objects. */
const callsOf = (styles: object[]) => [
  ...styles.map((style) => (cache: Cache) => cache.css(raw({ ...style }))),
  ...styles.map((style) => (cache: Cache) => cache.css(raw({ ...style }))),
  ...styles.map((style) => (cache: Cache) => cache.css(raw(style))),
]

/** A random number generator of a fixed seed (mulberry32), so that the generated styles are the same each run. */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const KEYS = [
  'width',
  'margin',
  'marginLeft',
  'fontSize',
  'animationDuration',
  'opacity',
  'userSelect',
  'label',
  '--x',
  'a;b',
  '1',
  '2',
]
const NESTED_KEYS = ['&:hover', '@media (min-width: 1px)', ':focus', '& > p', 'web', 'native']
const VALUES: unknown[] = [
  1,
  '1',
  0,
  '0',
  -0,
  1.5,
  ' 1 ',
  '',
  'b;c:d',
  'red',
  'none',
  '4:b',
  Number.NaN,
  undefined,
  null,
  false,
]

/** A generated style: plain values, and sometimes a nested style, a list or an `alpha()` value. */
function createStyle(random: () => number, depth = 0): Record<string, unknown> {
  const style: Record<string, unknown> = {}
  const count = Math.floor(random() * 4) + 1
  for (let index = 0; index < count; index++) {
    const roll = random()
    if (roll < 0.15 && depth < 2) {
      style[NESTED_KEYS[Math.floor(random() * NESTED_KEYS.length)]] = createStyle(random, depth + 1)
    } else if (roll < 0.18) style.display = ['block', 'grid']
    else if (roll < 0.2) style.color = alpha('#ff0000', 0.5)
    else if (roll < 0.22) style['&:focus'] = {}
    else {
      const key = KEYS[Math.floor(random() * KEYS.length)]
      style[key] = VALUES[Math.floor(random() * VALUES.length)]
    }
  }
  return style
}

describe('the memo of contents (hasStyleMemo)', () => {
  it('is off by default: no memo is made and the path of every call is the one without it', () => {
    vi.mocked(contentMemo.createContentMemo).mockClear()
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet() })
    cache.css({ color: 'red' })
    cache.css({ color: 'red' })
    cache.withStyleOptions({ hasVendorPrefixes: false }).css({ color: 'red' })
    const engine = createEngine({}, { prefix: 'e' })
    engine.css({ color: 'red' })
    expect(contentMemo.createContentMemo).not.toHaveBeenCalled()
    expect(contentMemo.readStableStyle).not.toHaveBeenCalled()
  })

  it('finds the same contents in a new object, and tells a string from a number (docs/options.md)', () => {
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo: true })
    const first = cache.css({ width: 1 }) // compiled and named
    const second = cache.css({ width: 1 }) // the same contents again: compiled, and remembered
    const found = cache.css({ width: 1 }) // and from now on found, not compiled
    const third = cache.css({ width: '1' }) // other contents: a string is not a number, and gets no unit
    expect([second, found]).toEqual([first, first])
    expect(third).not.toBe(first)
    expect(cache.extract().css).toContain(`.${first}{width:1px;}`)
    expect(cache.extract().css).toContain(`.${third}{width:1;}`)
  })

  it('is made by the option, of the cache and of an engine that makes its cache', () => {
    vi.mocked(contentMemo.createContentMemo).mockClear()
    createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo: true }).css({ width: 1 })
    createEngine({}, { prefix: 'e', hasStyleMemo: true }).css({ width: 1 })
    expect(contentMemo.createContentMemo).toHaveBeenCalledTimes(2)
  })

  it('gives every class, rule, registered style and page of the full path, on generated styles', () => {
    const random = createRandom(10)
    const styles = Array.from({ length: 400 }, () => createStyle(random))
    for (const options of [
      {},
      { hasLayers: false, hasLabels: false },
      { hasVendorPrefixes: false },
    ]) {
      const pair = createPair(options)
      const calls = Array.from({ length: 2000 }, () => {
        const first = styles[Math.floor(random() * styles.length)]
        const second = styles[Math.floor(random() * styles.length)]
        const roll = random()
        if (roll < 0.6) return (cache: Cache) => cache.css(raw({ ...first }))
        if (roll < 0.7) return (cache: Cache) => cache.css(raw(first))
        if (roll < 0.8) return (cache: Cache) => cache.css(raw({ ...first }), raw({ ...second }))
        if (roll < 0.9) {
          return (cache: Cache) => cache.cssWith({ label: 'Box', after: 'm-a' }, raw({ ...first }))
        }
        return (cache: Cache) => cache.cssIn('overrides', raw({ ...first }), false, null)
      })
      expectSame(pair, calls)
    }
  })

  describe('a class with no rule: what the memo names is always in the sheet', () => {
    it('answers for one cache only: a fresh cache writes the rule and its page has it', () => {
      const style = { color: 'red', padding: 8 }
      const first = createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo: true })
      const className = first.css({ ...style })
      const sheet = createMemorySheet()
      const second = createCache({ prefix: 'm', sheet, hasStyleMemo: true })
      expect(second.css({ ...style })).toBe(className)
      expect(sheet.rules.some((rule) => rule.includes(`.${className}{`))).toBe(true)
      const html = `<div class="${className}"></div>`
      expect(extractPageStyles(second, html).css).toContain(`.${className}{color:red;padding:8px;}`)
    })

    it('answers for one view only: two engines over one cache write what each view writes', () => {
      const pair = createPair()
      const views = (cache: Cache) => [
        cache.withStyleOptions({ hasVendorPrefixes: false }),
        cache.withStyleOptions({ hasColorFallbacks: false }),
        cache,
      ]
      const calls = [0, 1, 2, 0, 1, 2].flatMap((index) => [
        (cache: Cache) => views(cache)[index].css({ userSelect: 'none' }),
        (cache: Cache) => views(cache)[index].css({ color: alpha('#ff0000', 0.5) }),
      ])
      expectSame(pair, calls)
      // The view that came first wrote the class; the others name it and write nothing.
      expect(pair.on.sheet.rules).toContain('@layer m-components{.m-1fp6bg{user-select:none;}}')
    })

    it('writes the rule of a held class let go when the same contents come again', async () => {
      const sheet = createMemorySheet()
      const cache = createCache({ prefix: 'm', sheet, hasLayers: false, hasStyleMemo: true })
      const held = cache.cssHeld({}, { width: 4 })
      const release = (held.hold as () => () => void)()
      release()
      await new Promise((resolve) => setTimeout(resolve, 5))
      expect(sheet.rules).toEqual([])
      expect(cache.css({ width: 4 })).toBe(held.className)
      expect(cache.css({ width: 4 })).toBe(held.className)
      expect(sheet.rules).toEqual([`.${held.className}{width:4px;}`])
    })

    it('keeps for good a class it named, which a holder that comes later cannot take away', async () => {
      const sheet = createMemorySheet()
      const cache = createCache({ prefix: 'm', sheet, hasLayers: false, hasStyleMemo: true })
      const className = cache.css({ width: 4 })
      const held = cache.cssHeld({}, { width: 4 })
      expect(held).toEqual({ className, hold: undefined })
      await new Promise((resolve) => setTimeout(resolve, 5))
      expect(cache.css({ width: 4 })).toBe(className)
      expect(sheet.rules).toEqual([`.${className}{width:4px;}`])
    })

    it('marks the variables of a rule as the full path does, with pruning', () => {
      const theme = { palette: { primary: '#123456', text: '#111111' } }
      const engines = [false, true].map((hasStyleMemo) => {
        const cache = createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo })
        const engine = createEngine(theme, { cache })
        const styler = engine.createStyler({ name: 'Box' }, [
          ({ tone, theme: view }: { tone?: number; theme: typeof theme }) => ({
            color: tone ? view.palette.primary : view.palette.text,
          }),
        ])
        const classes = [1, 0, 1, 0].map((tone) => styler.getClassName({ tone }, undefined))
        const themeClass = engine.themeClass(theme)
        const page = cache.extractPage([themeClass, ...classes]).css
        return { classes, css: cache.extract().css, page }
      })
      expect(engines[1]).toEqual(engines[0])
    })

    it('serves every page of a cache: the second page of the same contents has the rule', () => {
      const pair = createPair()
      for (const { cache } of [pair.off, pair.on]) {
        const first = cache.css({ color: 'red' })
        const page1 = extractPageStyles(cache, `<p class="${first}"></p>`).css
        const again = cache.css({ color: 'red' })
        const page2 = extractPageStyles(cache, `<p class="${again}"></p>`).css
        expect(page2).toBe(page1)
        expect(page2).toContain(`.${first}{color:red;}`)
      }
    })
  })

  describe('the wrong style: equal contents only', () => {
    it('gives a number and a string of the same text what the full path gives each', () => {
      const pairs = [
        [{ width: 1 }, { width: '1' }],
        [{ width: 0 }, { width: '0' }],
        [{ width: -0 }, { width: 0 }],
        [{ width: 1.0 }, { width: 1 }],
        [{ width: ' 1 ' }, { width: '1' }],
        [{ animationDuration: 0 }, { animationDuration: '0' }],
        [{ opacity: 1 }, { opacity: '1' }],
      ]
      for (const styles of pairs) expectSame(createPair(), callsOf(styles))
      const { on } = createPair()
      expect(on.cache.css({ width: 1 })).not.toBe(on.cache.css({ width: '1' }))
    })

    it('gives keys in another order what the full path gives each order', () => {
      const styles = [
        { margin: 0, marginLeft: 4 },
        { marginLeft: 4, margin: 0 },
        { 2: 'a', 1: 'b', color: 'red' },
      ]
      expectSame(createPair(), callsOf(styles))
      const { on } = createPair()
      expect(on.cache.css({ margin: 0, marginLeft: 4 })).not.toBe(
        on.cache.css({ marginLeft: 4, margin: 0 })
      )
    })

    it('gives a value that looks like more declarations what the full path gives', () => {
      const styles = [
        { a: 'b;c:d' },
        { a: 'b', c: 'd' },
        { 'a;c': 'd' },
        { a: '' },
        { a: '1:a' },
        { '1:a': '' },
      ]
      expectSame(createPair(), callsOf(styles))
    })

    it('keeps each layer, label and class to come after apart', () => {
      const style = { color: 'red' }
      const calls = [
        (cache: Cache) => cache.css({ ...style }),
        (cache: Cache) => cache.cssIn('overrides', { ...style }),
        (cache: Cache) => cache.cssWith({ label: 'Box' }, { ...style }),
        (cache: Cache) => cache.cssWith({ after: 'm-a' }, { ...style }),
        (cache: Cache) => cache.cssWith({ after: 'm-b' }, { ...style }),
        (cache: Cache) => cache.cssWith({ label: 'Box', after: 'm-a' }, { label: 'Inner' }, style),
      ]
      expectSame(createPair(), [...calls, ...calls])
      for (const options of [{ hasLayers: false }, { hasLabels: false }, { suffix: '-x' }]) {
        expectSame(createPair(options), [...calls, ...calls])
      }
    })

    it('gives the style of the last call to a later merge, also for what writes no rule', () => {
      const pair = createPair({ hasLabels: false })
      const styles = [
        { color: 'red', width: undefined, margin: null, padding: false },
        { color: 'red' },
        { label: 'One', color: 'red' },
        { color: 'red', '&:hover': {} },
        { color: 'red', web: { margin: 1 }, native: { margin: 2 } },
        { color: 'red', web: 'x' },
      ]
      for (const style of [...styles, ...styles]) {
        for (const { cache } of [pair.off, pair.on]) {
          const className = cache.css(raw({ ...style }))
          expect(cache.registered.get(className)).toEqual(mergeStyles([style as StyleObject]))
          cache.css(className, { margin: 3, '&:hover': { color: 'blue' } })
        }
      }
      expect(readState(pair.on)).toEqual(readState(pair.off))
    })

    it('takes the full path for what is not a plain value, and gives what it gives', () => {
      const live = createLiveValue('--m-value-1', 4, 'px')
      const styles = [
        { color: alpha('#ff0000', 0.5) },
        { width: live },
        { color: { toString: () => 'red' } },
        { display: ['block', 'grid'] },
        { '&:hover': { display: ['block', 'grid'] } },
        Object.assign(Object.create({ color: 'blue' }) as object, { margin: 0 }),
        { [Symbol('s')]: 'x', margin: 0 },
        JSON.parse('{"__proto__":{"color":"red"},"margin":0}') as object,
        { '&:hover': JSON.parse('{"__proto__":{"color":"red"},"margin":0}') as object },
      ]
      expectSame(createPair(), callsOf(styles))
    })

    it('takes the full path for class names, entries, lists and nothing at all', () => {
      const pair = createPair()
      const calls = [
        (cache: Cache) => cache.css({ color: 'red' }),
        (cache: Cache) => cache.css('m-foreign', { color: 'red' }),
        (cache: Cache) => cache.css([{ color: 'red' }, { margin: 1 }]),
        (cache: Cache) => cache.css(cache.createEntry({ color: 'blue' }), { margin: 1 }),
        (cache: Cache) => cache.css(false, null, undefined, ''),
        (cache: Cache) =>
          cache.css(
            raw(() => 'x'),
            { color: 'red' }
          ),
      ]
      expectSame(pair, [...calls, ...calls])
    })

    it('reads a getter as many times as the full path does, and gives what it gives', () => {
      const runs = [false, true].map((hasStyleMemo) => {
        const cache = createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo })
        let top = 0
        let nested = 0
        const style = () =>
          Object.defineProperties({} as StyleObject, {
            width: { get: () => ++top % 2, enumerable: true },
            '&:hover': {
              enumerable: true,
              value: Object.defineProperty({}, 'width', {
                get: () => ++nested % 3,
                enumerable: true,
              }),
            },
          })
        const classes = Array.from({ length: 6 }, () => cache.css(raw(style())))
        return { classes, top, nested, css: cache.extract().css }
      })
      expect(runs[1]).toEqual(runs[0])
    })

    it('names the right class after it was emptied, with the rule in the sheet', () => {
      const pair = createPair()
      // Each style twice: the second call remembers it, so the memo fills and is emptied.
      const calls = Array.from({ length: contentMemo.CONTENT_STEP_LIMIT + 50 }, (_, index) => {
        const call = (cache: Cache) => cache.css({ left: index % 7 === 0 ? 0 : index })
        return [call, call]
      }).flat()
      expectSame(pair, calls)
      expect(pair.on.cache.css({ left: 1 })).toBe(pair.off.cache.css({ left: 1 }))
      expect(pair.on.sheet.rules.filter((rule) => rule.endsWith('{left:1px;}}'))).toHaveLength(1)
    })

    it('remembers a style the second time it comes, not the first', () => {
      vi.mocked(contentMemo.readStableStyle).mockClear()
      const { on } = createPair()
      on.cache.css({ left: 1 })
      expect(contentMemo.readStableStyle).not.toHaveBeenCalled()
      on.cache.css({ left: 1 })
      expect(contentMemo.readStableStyle).toHaveBeenCalledTimes(1)
      on.cache.css({ left: 1 })
      expect(contentMemo.readStableStyle).toHaveBeenCalledTimes(1)
      on.cache.css({})
      expect(contentMemo.readStableStyle).toHaveBeenCalledTimes(2)
    })
  })

  it('is not used with the development checks, which warn on every call as before', () => {
    vi.mocked(contentMemo.createContentMemo).mockClear()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const messages = [false, true].map((hasStyleMemo) => {
      warn.mockClear()
      const cache = createCache({
        prefix: 'm',
        sheet: createMemorySheet(),
        hasDevChecks: true,
        hasStyleMemo,
      })
      for (const width of [Number.NaN, 1, Number.NaN, Number.POSITIVE_INFINITY]) {
        cache.css({ width, color: 'red' })
      }
      return warn.mock.calls.map(([message]) => message as string)
    })
    warn.mockRestore()
    expect(messages[1]).toEqual(messages[0])
    expect(messages[0]).not.toEqual([])
    expect(contentMemo.createContentMemo).not.toHaveBeenCalled()
  })

  describe('with value repair, whose compile reads the declared values of the tokens', () => {
    /** The cache `make` gives, and a spy on `find` of the last memo of contents it made. */
    const spyMemo = (make: () => Cache) => {
      vi.mocked(contentMemo.createContentMemo).mockClear()
      const cache = make()
      const { results } = vi.mocked(contentMemo.createContentMemo).mock
      const memo = results[results.length - 1].value as contentMemo.ContentMemo
      return { cache, find: vi.spyOn(memo, 'find') }
    }
    /** The class `find` gave the last time it was called. */
    const lastFound = (find: ReturnType<typeof spyMemo>['find']) => find.mock.results.at(-1)?.value

    it('is used, on a cache made with it and on a view, and is emptied when the declared values change', () => {
      const repairing = [
        () =>
          createCache({
            prefix: 'm',
            sheet: createMemorySheet(),
            hasValueRepair: true,
            hasStyleMemo: true,
          }),
        () =>
          createCache({
            prefix: 'm',
            sheet: createMemorySheet(),
            hasStyleMemo: true,
          }).withStyleOptions({
            hasValueRepair: true,
          }),
      ]
      for (const make of repairing) {
        const { cache, find } = spyMemo(make)
        const classes = [1, 2, 3].map(() => cache.css({ width: 'var(--n)px' }))
        // Compiled, remembered at the second call, found at the third.
        expect(find.mock.results.map(({ value }) => value as unknown)).toEqual([
          undefined,
          undefined,
          classes[0],
        ])
        cache.registerValues(() => ({ '--n': '4px' }))
        const after = cache.css({ width: 'var(--n)px' })
        expect(lastFound(find)).toBeUndefined()
        expect(after).not.toBe(classes[0])
        expect(cache.getRules(after)).toEqual([`@layer m-components{.${after}{width:var(--n);}}`])
      }
    })

    describe('the memo of merged class names', () => {
      const changed = () => ({ '--n': '4px' })
      const options = { prefix: 'm', hasDevChecks: false }
      /** The class names of two styles made on `cache` with `--n` declared as `2`. */
      const makeNames = (cache: Cache) => {
        cache.registerValues(() => ({ '--n': '2' }))
        return [cache.css({ width: 'var(--n)px' }), cache.css({ color: 'red' })]
      }
      /** The class that a cache with no memo of the merge gives after `--n` changed. */
      const freshMerge = () => {
        const fresh = createCache({ ...options, sheet: createMemorySheet(), hasValueRepair: true })
        const names = makeNames(fresh)
        fresh.registerValues(changed)
        return fresh.css(...names)
      }

      it('is emptied when the declared values change, with value repair, on a cache and on a view', () => {
        const makers = [
          () => createCache({ ...options, sheet: createMemorySheet(), hasValueRepair: true }),
          () =>
            createCache({ ...options, sheet: createMemorySheet() }).withStyleOptions({
              hasValueRepair: true,
            }),
        ]
        for (const make of makers) {
          const cache = make()
          const names = makeNames(cache)
          const before = cache.css(...names)
          cache.registerValues(changed)
          const after = cache.css(...names)
          expect(after).not.toBe(before)
          expect(after).toBe(freshMerge())
        }
      })

      it('keeps its classes across registerValues without value repair', () => {
        const cache = createCache({ ...options, sheet: createMemorySheet() })
        const names = makeNames(cache)
        const before = cache.css(...names)
        cache.registerValues(changed)
        expect(cache.css(...names)).toBe(before)
      })
    })

    it('keeps what the memo of style options without value repair holds', () => {
      const { cache, find } = spyMemo(() =>
        createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo: true })
      )
      const className = [1, 2].map(() => cache.css({ width: 'var(--n)px' }))[0]
      cache.registerValues(() => ({ '--n': '4px' }))
      cache.css({ width: 'var(--n)px' })
      expect(lastFound(find)).toBe(className)
    })

    it('names after a change of theme what it names without the memo (the unit of a token changed)', () => {
      const run = (hasStyleMemo: boolean) => {
        const engine = createEngine(
          { space: { a: '4' } },
          { prefix: 'p', hasValueRepair: true, hasStyleMemo, hasDevChecks: false }
        )
        const make = () =>
          engine.cache.css({ margin: `${engine.refs.space.a}px`, color: 'var(--p-c)1F' })
        const classes = [make(), make(), make()]
        engine.setTheme({ space: { a: '4px' } })
        classes.push(make(), make(), make())
        return { classes, rules: classes.map((className) => engine.cache.getRules(className)) }
      }
      const withMemo = run(true)
      expect(withMemo).toEqual(run(false))
      expect(withMemo.classes[3]).not.toBe(withMemo.classes[0])
      expect(withMemo.rules[0][0]).toContain('margin:calc(var(--p-space-a) * 1px)')
      expect(withMemo.rules[3][0]).toContain('margin:var(--p-space-a);')
    })

    /**
     * Each style of `styles` three times (the third is found), under each set of declared values of
     * `values` in turn and then the first again, on a cache with the memo and one without: each call
     * names the same class on both, and both end alike.
     */
    const expectRepairedSame = (styles: object[], values: Record<string, string>[]) => {
      const pair = createPair({ hasValueRepair: true })
      const calls = [...values, values[0]].flatMap((declared) => [
        (cache: Cache) => cache.registerValues(() => declared),
        ...callsOf(styles),
      ])
      expectSame(pair, calls)
    }

    it('gives what the full path gives: a reference followed by two hex digits', () => {
      const styles = [
        { color: 'var(--x)1F' },
        { border: '1px solid var(--x)80' },
        { color: 'var(--x, var(--y)1F)' },
      ]
      expectRepairedSame(styles, [{ '--x': '#fff' }, { '--x': '#000', '--y': '#111' }])
    })

    it('gives what the full path gives: a minus before a reference', () => {
      const styles = [
        { marginLeft: '-var(--n)' },
        { margin: '0 -var(--n)' },
        { top: '-var(--n)px' },
      ]
      expectRepairedSame(styles, [{ '--n': '2' }, { '--n': '4px' }])
    })

    it('gives what the full path gives: a reference followed by a time unit', () => {
      const styles = [
        { transitionDuration: 'var(--d)ms' },
        { animationDelay: 'var(--d)s' },
        { transition: 'opacity var(--d)ms ease' },
      ]
      expectRepairedSame(styles, [{ '--d': '150' }, { '--d': '150ms' }, {}])
    })

    it('gives what the full path gives: a reference followed by a length or another unit', () => {
      const styles = [
        { width: 'var(--n)px' },
        { height: 'var(--n)rem', margin: '0 var(--n)rem' },
        { width: 'var(--gap, 8px)px', left: 'var(--other)px' },
      ]
      const values: Record<string, string>[] = [
        { '--n': '2' },
        { '--n': '4px' },
        { '--n': '1.5rem', '--other': '#fff' },
        {},
      ]
      expectRepairedSame(styles, values)
      // The values decide: the same style is three classes under the first three.
      const { on } = createPair({ hasValueRepair: true })
      const classes = values.slice(0, 3).map((declared) => {
        on.cache.registerValues(() => declared)
        return [1, 2, 3].map(() => on.cache.css({ width: 'var(--n)px' }))[2]
      })
      expect(new Set(classes).size).toBe(3)
    })

    it('gives what the full path gives: nested styles, lists and custom properties', () => {
      const styles = [
        { '&:hover': { width: 'var(--n)px' } },
        { '@media print': { margin: '-var(--n)px' } },
        { color: ['var(--x)1F', 'red'] },
        { '--gap': 'var(--n)px', width: 'var(--n)px' },
      ]
      expectRepairedSame(styles, [{ '--n': '2' }, { '--n': '4px' }])
    })
  })
})

/** A theme set whose default is `defaultName`, as a provider declares it. */
const themeSetOf = (defaultName: string): ThemeSetScope => ({
  attribute: 'data-theme',
  schemes: { day: 'light', night: 'dark' },
  defaultName,
  system: undefined,
})

/** Styles whose conditions read the theme set of the page. */
const CONDITIONAL_STYLES = [
  { [createSchemeKey('dark')]: { color: 'red' } },
  { margin: 0, [createThemeNameKey('night')]: { color: 'blue' } },
]

describe('registering a theme set, which the conditions read', () => {
  it('names after another set what it names without the memo', () => {
    const pair = createPair()
    const calls = callsOf(CONDITIONAL_STYLES)
    const register = (scope: ThemeSetScope) => (cache: Cache) => cache.registerThemeSet(scope)
    expectSame(pair, [
      ...calls,
      register(themeSetOf('day')),
      ...calls,
      register(themeSetOf('night')),
      ...calls,
    ])
  })

  it('merges class names again after another set, with the memo and without it', () => {
    for (const hasStyleMemo of [false, true]) {
      const make = () =>
        createCache({
          prefix: 'm',
          sheet: createMemorySheet(),
          hasStyleMemo,
          hasDevChecks: false,
        })
      const namesOn = (cache: Cache) => CONDITIONAL_STYLES.map((style) => cache.css(raw(style)))
      // One cache merges the names before the set and after it; the other only after it.
      const late = make()
      const names = namesOn(late)
      const before = late.css(...names)
      late.registerThemeSet(themeSetOf('day'))
      const fresh = make()
      expect(namesOn(fresh)).toEqual(names)
      fresh.registerThemeSet(themeSetOf('day'))
      const after = late.css(...names)
      expect(after).not.toBe(before)
      expect(after).toBe(fresh.css(...names))
      expect(late.getRules(after)).toEqual(fresh.getRules(after))
    }
  })

  it('keeps what the memo holds when the same set is registered again, as at each render', () => {
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo: true })
    cache.registerThemeSet(themeSetOf('day'))
    cache.css({ top: 1 })
    cache.css({ top: 1 })
    cache.registerThemeSet(themeSetOf('day'))
    vi.mocked(contentMemo.readStableStyle).mockClear()
    const find = cache.css({ top: 1 })
    expect(contentMemo.readStableStyle).not.toHaveBeenCalled()
    expect(cache.getRules(find)).not.toEqual([])
  })
})

describe('the memo turned on and off after the cache is made (setStyleMemo)', () => {
  /** The values of the tokens that value repair reads, changed in the middle of a sequence. */
  const DECLARED: Record<string, string>[] = [{ '--n': '2' }, { '--n': '4px' }, {}]

  it('gives the classes and rules of no memo on generated styles, switched mid-sequence', () => {
    vi.mocked(contentMemo.readStableStyle).mockClear()
    for (const options of [{}, { hasLayers: false, hasLabels: false }, { hasValueRepair: true }]) {
      const random = createRandom(29)
      const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]
      const pair = createPair(options)
      const plain = pair.off
      const switched = createPair(options).off
      const viewOf = (cache: Cache) => cache.withStyleOptions({ hasVendorPrefixes: false })
      const styles = [
        ...Array.from({ length: 40 }, () => createStyle(random)),
        { width: 'var(--n)px' },
        { '&:hover': { margin: '-var(--n)px' } },
        ...CONDITIONAL_STYLES,
      ]
      for (let step = 0; step < 1500; step++) {
        const roll = random()
        // The setting is asked of the cache or of a view of it: it is the one setting.
        if (roll < 0.05) {
          const asked = random() < 0.5 ? switched.cache : viewOf(switched.cache)
          asked.setStyleMemo(random() < 0.5)
        } else if (roll < 0.07) {
          const declared = pick(DECLARED)
          for (const { cache } of [plain, switched]) cache.registerValues(() => declared)
        } else if (roll < 0.09) {
          const scope = themeSetOf(pick(['day', 'night']))
          for (const { cache } of [plain, switched]) cache.registerThemeSet(scope)
        }
        const style = pick(styles)
        const layer = pick(['components', 'overrides'] as const)
        const label = pick([undefined, 'Box'])
        const after = pick([undefined, 'm-a'])
        const isView = random() < 0.3
        const [expected, actual] = [plain, switched].map(({ cache }) =>
          (isView ? viewOf(cache) : cache).cssWith({ layer, label, after }, raw({ ...style }))
        )
        expect(actual).toBe(expected)
      }
      expect(readState(switched)).toEqual(readState(plain))
    }
    // Without this the comparisons could pass with a memo that was never turned on.
    expect(contentMemo.readStableStyle).toHaveBeenCalled()
  })

  it('makes its memo at the first call after it is turned on, and reads none while it is off', () => {
    vi.mocked(contentMemo.createContentMemo).mockClear()
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet() })
    cache.css({ color: 'red' })
    cache.setStyleMemo(true)
    expect(contentMemo.createContentMemo).not.toHaveBeenCalled()
    cache.css({ color: 'red' })
    cache.css({ color: 'red' })
    expect(contentMemo.createContentMemo).toHaveBeenCalledTimes(1)
    cache.setStyleMemo(false)
    vi.mocked(contentMemo.readStableStyle).mockClear()
    cache.css({ color: 'blue' })
    cache.css({ color: 'blue' })
    expect(contentMemo.readStableStyle).not.toHaveBeenCalled()
  })

  it('is one setting for a cache and its views, those made before and after', () => {
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet() })
    const before = cache.withStyleOptions({ hasVendorPrefixes: false })
    before.setStyleMemo(true)
    const views = [cache, before, cache.withStyleOptions({ hasColorFallbacks: false })]
    for (const view of views) {
      vi.mocked(contentMemo.readStableStyle).mockClear()
      view.css({ top: 1 })
      view.css({ top: 1 })
      expect(contentMemo.readStableStyle).toHaveBeenCalled()
    }
    cache.setStyleMemo(false)
    vi.mocked(contentMemo.readStableStyle).mockClear()
    for (const view of views) view.css({ top: 1 })
    expect(contentMemo.readStableStyle).not.toHaveBeenCalled()
  })

  it('forgets a class named with old declared values, also when they changed while it was off', () => {
    const cache = createCache({
      prefix: 'm',
      sheet: createMemorySheet(),
      hasValueRepair: true,
      hasStyleMemo: true,
    })
    cache.registerValues(() => ({ '--n': '2' }))
    const before = [1, 2, 3].map(() => cache.css({ width: 'var(--n)px' }))[2]
    cache.setStyleMemo(false)
    cache.registerValues(() => ({ '--n': '4px' }))
    cache.setStyleMemo(true)
    const after = cache.css({ width: 'var(--n)px' })
    expect(after).not.toBe(before)
    expect(cache.getRules(after)).toEqual([`@layer m-components{.${after}{width:var(--n);}}`])
  })

  it('makes no memo with the development checks', () => {
    vi.mocked(contentMemo.createContentMemo).mockClear()
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet(), hasDevChecks: true })
    cache.setStyleMemo(true)
    cache.css({ color: 'red' })
    cache.css({ color: 'red' })
    expect(contentMemo.createContentMemo).not.toHaveBeenCalled()
  })

  it('is not part of the stamp of the options, so a server and a browser may differ in it', () => {
    const [off, on] = [false, true].map((hasStyleMemo) =>
      createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo })
    )
    expect(on.fingerprint).toBe(off.fingerprint)
    off.setStyleMemo(true)
    expect(off.fingerprint).toBe(on.fingerprint)
  })
})
