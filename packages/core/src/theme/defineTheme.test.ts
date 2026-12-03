import { defineTheme, type DefinedTheme, type ThemeModes, type ThemePath } from './defineTheme'
import { mergeDeep } from './mergeDeep'
import { asIs, fallback, val, variable } from './tokenMarks'
import { MODE_MARK } from './tokenMode'

/** The symbol keys of every container of `value`, deeply: a theme that defineTheme made has none. */
function collectSymbols(value: unknown, found: symbol[] = [], seen = new Set<unknown>()): symbol[] {
  if (typeof value !== 'object' || value === null || seen.has(value)) return found
  seen.add(value)
  found.push(...Object.getOwnPropertySymbols(value))
  for (const member of Object.values(value)) collectSymbols(member, found, seen)
  return found
}

describe('defineTheme', () => {
  const theme = {
    palette: variable({ primary: '#0b57d0' }),
    soft: fallback({ tone: '#eee' }),
    layers: val({ modal: 100 }),
    settings: asIs({ depth: 3, inner: variable({ color: '#222' }) }),
    list: asIs([1, 2]),
    grid: { columns: 12 },
  }

  it('writes the dotted path of each mark into $modes, nested marks included', () => {
    expect(defineTheme(theme).$modes).toEqual({
      palette: 'variable',
      soft: 'fallback',
      layers: 'val',
      settings: 'asIs',
      'settings.inner': 'variable',
      list: 'asIs',
    })
  })

  it('gives back a plain theme: the same keys and values, and no symbol key anywhere', () => {
    const defined = defineTheme(theme)
    expect(collectSymbols(defined)).toEqual([])
    expect(Object.getOwnPropertySymbols(defined.settings)).toEqual([])
    expect(defined.palette).toEqual({ primary: '#0b57d0' })
    expect(defined.list).toEqual([1, 2])
    expect(Array.isArray(defined.list)).toBe(true)
    expect(Object.keys(defined)).toEqual([
      'palette',
      'soft',
      'layers',
      'settings',
      'list',
      'grid',
      '$modes',
    ])
  })

  it('does not change the theme it is given, whose marks stay: the same objects can be shared', () => {
    const marked = asIs({ gap: 1 })
    const given = { ds: marked, other: { a: 1 } }
    const defined = defineTheme(given)
    expect(defined.ds).not.toBe(marked)
    expect(Object.getOwnPropertySymbols(marked)).toEqual([MODE_MARK])
    expect(Object.keys(given)).toEqual(['ds', 'other'])
  })

  it('gives the same theme again, as plain data: JSON and structuredClone make an identical copy', () => {
    const defined = defineTheme(theme)
    expect(JSON.parse(JSON.stringify(defined))).toEqual(defined)
    expect(structuredClone(defined)).toEqual(defined)
    expect(JSON.stringify(JSON.parse(JSON.stringify(defined)))).toBe(JSON.stringify(defined))
    expect(defineTheme(structuredClone(defined))).toEqual(defined)
  })

  it('merges the $modes the author wrote, and the author wins on a path both have', () => {
    const defined = defineTheme({
      $modes: { layers: 'asIs', 'grid.columns': 'val', breakpoints: 'raw' },
      layers: val({ modal: 100 }),
      palette: variable({ primary: '#111' }),
      grid: { columns: 12 },
      breakpoints: { md: 600 },
    })
    expect(defined.$modes).toEqual({
      layers: 'asIs',
      palette: 'variable',
      'grid.columns': 'val',
      breakpoints: 'asIs',
    })
  })

  it('has an empty $modes when nothing is marked and nothing was written', () => {
    expect(defineTheme({ a: { b: 1 } })).toEqual({ a: { b: 1 }, $modes: {} })
  })

  it('marks the root by the empty path', () => {
    expect(defineTheme(val({ a: 1 })).$modes).toEqual({ '': 'val' })
  })

  it('is idempotent', () => {
    const once = defineTheme(theme)
    expect(defineTheme(once)).toEqual(once)
  })

  it('keeps a member that is not enumerable, an accessor, a prototype and a function', () => {
    const breakpoints = { md: 600 }
    Object.defineProperty(breakpoints, 'up', { value: (key: string) => `@media ${key}` })
    class Box {
      size = 1
    }
    const box = new Box()
    const fn = () => 'x'
    const withGetter = {
      get now() {
        return 'now'
      },
    }
    const noProto = Object.assign(Object.create(null) as Record<string, number>, { a: 1 })
    const defined = defineTheme({ breakpoints: asIs(breakpoints), box, fn, withGetter, noProto })
    expect(Object.keys(defined.breakpoints)).toEqual(['md'])
    expect(
      (defined.breakpoints as typeof breakpoints & { up: (k: string) => string }).up('x')
    ).toBe('@media x')
    expect(defined.box).toBe(box)
    expect(defined.fn).toBe(fn)
    expect(Object.getOwnPropertyDescriptor(defined.withGetter, 'now')?.get).toBeTypeOf('function')
    expect(Object.getPrototypeOf(defined.noProto)).toBeNull()
    expect(defined.$modes).toEqual({ breakpoints: 'asIs' })
  })

  it('keeps a symbol key of the author, and a hole of an array', () => {
    const own = Symbol('own')
    const holey = [1, 2, 3]
    delete holey[1]
    const defined = defineTheme({ [own]: { a: 1 }, holey })
    expect(defined[own]).toEqual({ a: 1 })
    expect(1 in defined.holey).toBe(false)
    expect(defined.holey.length).toBe(3)
  })

  it('records a part that is shared under two paths at both', () => {
    const shared = asIs({ n: 1 })
    expect(defineTheme({ a: shared, b: { c: shared } }).$modes).toEqual({
      a: 'asIs',
      'b.c': 'asIs',
    })
  })

  it('keeps a cycle, as a cycle of the copy', () => {
    const part: Record<string, unknown> = { n: 1 }
    part.self = part
    const defined = defineTheme({ part: asIs(part) })
    const copy = defined.part as { n: number; self: unknown }
    expect(copy).not.toBe(part)
    expect(copy.self).toBe(copy)
    expect(defined.$modes).toEqual({ part: 'asIs' })
  })

  it('merges with mergeDeep like any plain theme: the $modes of both sides join by path', () => {
    const base = defineTheme({ a: asIs({ x: 1 }), b: { y: 2 } })
    const merged = mergeDeep(base, defineTheme({ b: val({ y: 3 }) }))
    expect(merged.$modes).toEqual({ a: 'asIs', b: 'val' })
    expect(collectSymbols(merged)).toEqual([])
  })

  it('throws a TypeError for what is no theme, a $modes that is no object, and an entry that is no mode', () => {
    expect(() => defineTheme([] as never)).toThrow(TypeError)
    expect(() => defineTheme(null as never)).toThrow('defineTheme takes a theme')
    expect(() => defineTheme(new Date() as never)).toThrow(TypeError)
    expect(() => defineTheme({ $modes: 'asIs' } as never)).toThrow(
      "defineTheme reads $modes as an object of dotted paths to modes ({ breakpoints: 'asIs' }), and got string."
    )
    expect(() => defineTheme({ $modes: ['asIs'] } as never)).toThrow(TypeError)
    expect(() => defineTheme({ a: 1, $modes: { a: 'asis' } } as never)).toThrow(
      'defineTheme reads $modes["a"] as a mode (variable, fallback, val or asIs), and got asis.'
    )
  })
})

describe('the type of defineTheme', () => {
  const theme = defineTheme({
    palette: { primary: '#111', shades: ['a', 'b'] },
    grid: { columns: 12 },
    fn: (value: number) => value,
    $modes: { grid: 'val', 'palette.shades': 'asIs' },
  })

  it('keeps the type of the theme, and adds $modes', () => {
    expectTypeOf(theme.palette).toEqualTypeOf<{ primary: string; shades: string[] }>()
    expectTypeOf(theme.grid.columns).toEqualTypeOf<number>()
    expectTypeOf(theme.fn).toEqualTypeOf<(value: number) => number>()
    expectTypeOf(theme).toExtend<{ $modes: ThemeModes<typeof theme> }>()
    const plain = defineTheme({ palette: { primary: '#111' } })
    expectTypeOf(plain.palette.primary).toEqualTypeOf<string>()
    expectTypeOf(plain).toExtend<DefinedTheme<{ palette: { primary: string } }>>()
  })

  it('writes the marks into the type of $modes, nested and at the root, with no brand left', () => {
    const marked = defineTheme({
      sizes: asIs({ md: 4 }),
      palette: { primary: '#000' },
      grid: val({ cols: 12, inner: variable({ gap: 2 }) }),
      steps: val([1, 2] as const),
    })
    expectTypeOf(marked.$modes.sizes).toEqualTypeOf<'asIs'>()
    expectTypeOf(marked.$modes.grid).toEqualTypeOf<'val'>()
    expectTypeOf(marked.$modes['grid.inner']).toEqualTypeOf<'variable'>()
    expectTypeOf(marked.$modes.steps).toEqualTypeOf<'val'>()
    expectTypeOf(marked.steps).toEqualTypeOf<readonly [1, 2]>()
    expectTypeOf<keyof typeof marked.sizes>().toEqualTypeOf<'md'>()
    expectTypeOf<keyof typeof marked.grid.inner>().toEqualTypeOf<'gap'>()
    const root = defineTheme(asIs({ a: 1, b: { c: 2 } }))
    expectTypeOf(root.$modes['']).toEqualTypeOf<'asIs'>()
    expectTypeOf<keyof typeof root>().toEqualTypeOf<'a' | 'b' | '$modes'>()
  })

  it('lets the $modes the author wrote win over a mark on the same path', () => {
    const both = defineTheme({ sizes: asIs({ md: 4 }), $modes: { sizes: 'val' } })
    expectTypeOf(both.$modes.sizes).toEqualTypeOf<'val'>()
  })

  it('lets a mark replace an earlier one, as it does at run time', () => {
    const doubled = defineTheme({ sizes: val(asIs({ md: 4 })) })
    expectTypeOf(doubled.$modes.sizes).toEqualTypeOf<'val'>()
    expect(doubled.$modes).toEqual({ sizes: 'val' })
  })

  it('gives a theme that is assignable to its original type and to looser ones', () => {
    const marked = defineTheme({
      sizes: asIs({ md: 4, lg: 8 }),
      palette: { primary: '#000' },
      grid: val({ cols: 12, inner: variable({ gap: 2 }) }),
    })
    interface Original {
      sizes: { md: number; lg: number }
      palette: { primary: string }
      grid: { cols: number; inner: { gap: number } }
    }
    interface Weak {
      md?: number
      xl?: number
    }
    expectTypeOf(marked).toExtend<Original>()
    expectTypeOf(marked.sizes).toExtend<Weak>()
    expectTypeOf(marked).toExtend<{ sizes?: Weak; other?: number }>()
    expectTypeOf(marked.sizes).toExtend<Record<string, number>>()
    expectTypeOf(marked).toExtend<Record<string, unknown>>()
    expectTypeOf(marked).toExtend<{ sizes: Record<string, number> }>()
  })

  it('gives a theme that fits the interface of a library with an optional $modes, and an app that extends it', () => {
    interface Library {
      sizes: Record<string, number>
      palette: { primary: string }
      readonly $modes?: { readonly sizes: 'asIs' }
    }
    interface App extends Library {
      grid: { cols: number; inner: { gap: number } }
      readonly $modes?: {
        readonly sizes: 'asIs'
        readonly grid: 'val'
        readonly 'grid.inner': 'variable'
      }
    }
    const marked = defineTheme({
      sizes: asIs({ md: 4 }),
      palette: { primary: '#000' },
      grid: val({ cols: 12, inner: variable({ gap: 2 }) }),
    })
    expectTypeOf(marked).toExtend<Library>()
    expectTypeOf(marked).toExtend<App>()
  })

  it('rejects a theme marked val where the interface says asIs', () => {
    interface Library {
      sizes: Record<string, number>
      readonly $modes?: { readonly sizes: 'asIs' }
    }
    const wrong = defineTheme({ sizes: val({ md: 4 }) })
    expectTypeOf(wrong).not.toExtend<Library>()
  })

  it('gives any for any', () => {
    expectTypeOf(defineTheme(JSON.parse('{}'))).toBeAny()
  })

  it('names the dotted paths of the theme, at any depth, an index of a list included, and no function', () => {
    type Paths = ThemePath<{
      a: { b: { c: number }; list: { d: string }[] }
      fn: () => void
      $modes: { a: 'val' }
    }>
    expectTypeOf<Paths>().toEqualTypeOf<
      'a' | 'a.b' | 'a.b.c' | 'a.list' | `a.list.${number}` | `a.list.${number}.d` | 'fn'
    >()
  })

  it('types $modes as the paths of the theme to modes: a path that is no path and a name that is no mode are errors', () => {
    const modes: ThemeModes<{ a: { b: number } }> = { a: 'val', 'a.b': 'raw' }
    expectTypeOf(modes).toExtend<{ a?: string; 'a.b'?: string }>()
    const typos = () => {
      // @ts-expect-error a typo in a path
      defineTheme({ a: { b: 1 }, $modes: { 'a.c': 'val' } })
      // @ts-expect-error a typo in a mode
      defineTheme({ a: { b: 1 }, $modes: { a: 'vall' } })
    }
    // @ts-expect-error a path that the theme does not have
    const missing: ThemeModes<{ a: number }> = { b: 'val' }
    expect(typos).toBeTypeOf('function')
    expect(missing).toBeDefined()
  })
})
