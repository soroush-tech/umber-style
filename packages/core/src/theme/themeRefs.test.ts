import { expectTypeOf } from 'vitest'
import { defineTheme, type ThemeModes } from './defineTheme'
import type { ThemeRefs } from './themeRefs'
import { createTokens } from './tokens'
import { asIs, fallback, val, variable } from './tokenMarks'

/** What a token that is a variable or a fallback is in a style function. */
type Ref = `var(--${string})`

describe('ThemeRefs', () => {
  it('types a token of mode variable, the default, as a reference, and keeps the shape', () => {
    const theme = { palette: { primary: '#0b57d0' }, space: [0, 4, 8], flag: true, none: null }
    expectTypeOf<ThemeRefs<typeof theme>>().toEqualTypeOf<{
      palette: { primary: Ref }
      space: Ref[]
      flag: boolean
      none: null
    }>()
  })

  it('keeps booleans, functions, null, undefined, optional and readonly members, and tuples', () => {
    interface Source {
      readonly name: string
      optional?: number
      nothing: undefined
      call(value: number): number
      pair: readonly [number, string]
      list: readonly number[]
    }
    expectTypeOf<ThemeRefs<Source>>().toEqualTypeOf<{
      readonly name: Ref
      optional?: Ref | undefined
      nothing: undefined
      call: (value: number) => number
      pair: readonly [Ref, Ref]
      list: readonly Ref[]
    }>()
  })

  it('keeps a part of mode asIs, and breakpoints and components by default', () => {
    const theme = {
      breakpoints: ['40em'],
      components: { Button: { color: 'red' } },
      grid: { columns: 12 },
      $modes: { grid: 'asIs' },
    } as const
    expectTypeOf<ThemeRefs<typeof theme>['breakpoints']>().toEqualTypeOf<readonly ['40em']>()
    expectTypeOf<ThemeRefs<typeof theme>['components']>().toEqualTypeOf<{
      readonly Button: { readonly color: 'red' }
    }>()
    expectTypeOf<ThemeRefs<typeof theme>['grid']>().toEqualTypeOf<{ readonly columns: 12 }>()
    expectTypeOf<ThemeRefs<typeof theme>['$modes']>().toEqualTypeOf<{ readonly grid: 'asIs' }>()
  })

  it('reads the mode of each part from a literal $modes path, by its current name or its old one', () => {
    const theme = defineTheme({
      zIndex: { modal: 10, popup: 20 },
      depth: { a: 1 },
      line: { b: 1 },
      palette: { primary: '#fff', accent: '#000' },
      $modes: {
        zIndex: 'val',
        'zIndex.popup': 'variable',
        depth: 'inline',
        line: 'raw',
        'palette.accent': 'fallback',
      },
    })
    type Refs = ThemeRefs<typeof theme>
    expectTypeOf<Refs['zIndex']['modal']>().toEqualTypeOf<number>()
    expectTypeOf<Refs['zIndex']['popup']>().toEqualTypeOf<Ref>()
    expectTypeOf<Refs['depth']['a']>().toEqualTypeOf<number>()
    expectTypeOf<Refs['line']['b']>().toEqualTypeOf<number>()
    expectTypeOf<Refs['palette']['primary']>().toEqualTypeOf<Ref>()
    expectTypeOf<Refs['palette']['accent']>().toEqualTypeOf<Ref>()
  })

  it('reads the mode of a part from its mark, and a deeper mark beats an outer one', () => {
    const theme = defineTheme({
      a: val({ x: 1 }),
      b: asIs({ y: 2, inner: variable({ z: 3 }) }),
      c: fallback({ w: 4 }),
      d: { v: 5 },
    })
    type Refs = ThemeRefs<typeof theme>
    expectTypeOf<Refs['a']['x']>().toEqualTypeOf<number>()
    expectTypeOf<Refs['b']['y']>().toEqualTypeOf<number>()
    expectTypeOf<Refs['b']['inner']['z']>().toEqualTypeOf<Ref>()
    expectTypeOf<Refs['c']['w']>().toEqualTypeOf<Ref>()
    expectTypeOf<Refs['d']['v']>().toEqualTypeOf<Ref>()
  })

  it('reads a mark beneath a part that is asIs by default, and a literal path under it', () => {
    const marked = defineTheme({ components: { Button: variable({ color: 'red' }), size: 4 } })
    expectTypeOf<ThemeRefs<typeof marked>['components']['Button']['color']>().toEqualTypeOf<Ref>()
    expectTypeOf<ThemeRefs<typeof marked>['components']['size']>().toEqualTypeOf<number>()
    const literal = defineTheme({
      breakpoints: { md: '40em' },
      components: { Button: { color: 'red' }, size: 4 },
      $modes: { 'components.Button.color': 'variable' },
    })
    expectTypeOf<ThemeRefs<typeof literal>['components']['Button']['color']>().toEqualTypeOf<Ref>()
    expectTypeOf<ThemeRefs<typeof literal>['components']['size']>().toEqualTypeOf<number>()
    expectTypeOf<ThemeRefs<typeof literal>['breakpoints']['md']>().toEqualTypeOf<string>()
  })

  it('reads a list that is marked as an array of its items, in the mode of the mark', () => {
    const theme = defineTheme({ steps: val([1, 2]), tones: fallback(['a', 'b']) })
    expectTypeOf<ThemeRefs<typeof theme>['steps']>().toEqualTypeOf<number[]>()
    expectTypeOf<ThemeRefs<typeof theme>['tones']>().toEqualTypeOf<Ref[]>()
  })

  it('reads an optional $modes that an interface declares, as a required one is read', () => {
    interface Library {
      sizes: Record<string, number>
      palette: { primary: string }
      readonly $modes?: { readonly sizes: 'asIs' }
    }
    type Refs = ThemeRefs<Library>
    expectTypeOf<Refs['sizes']['md']>().toEqualTypeOf<number>()
    expectTypeOf<Refs['palette']['primary']>().toEqualTypeOf<Ref>()
    interface App extends Library {
      grid: { cols: number; inner: { gap: number } }
      readonly $modes?: {
        readonly sizes: 'asIs'
        readonly grid: 'val'
        readonly 'grid.inner': 'variable'
      }
    }
    expectTypeOf<ThemeRefs<App>['sizes']['md']>().toEqualTypeOf<number>()
    expectTypeOf<ThemeRefs<App>['grid']['cols']>().toEqualTypeOf<number>()
    expectTypeOf<ThemeRefs<App>['grid']['inner']['gap']>().toEqualTypeOf<Ref>()
  })

  it('reads the modes of an open interface that an app adds entries to', () => {
    interface LibraryModes {
      readonly sizes: 'asIs'
    }
    interface Library {
      sizes: Record<string, number>
      readonly $modes?: LibraryModes
    }
    interface Added {
      readonly grid: 'val'
    }
    interface App extends Library {
      grid: { cols: number }
      readonly $modes?: LibraryModes & Added
    }
    expectTypeOf<ThemeRefs<App>['sizes']['md']>().toEqualTypeOf<number>()
    expectTypeOf<ThemeRefs<App>['grid']['cols']>().toEqualTypeOf<number>()
  })

  it('reads an interface whose $modes is wide or open as having no modes', () => {
    interface Open {
      sizes: { md: number }
      $modes?: ThemeModes<{ sizes: { md: number } }>
    }
    interface Loose {
      sizes: { md: number }
      $modes?: Record<string, string>
    }
    expectTypeOf<ThemeRefs<Open>['sizes']['md']>().toEqualTypeOf<Ref>()
    expectTypeOf<ThemeRefs<Loose>['sizes']['md']>().toEqualTypeOf<Ref>()
  })

  it('reads a union of $modes (several registered themes): a part is kept only where each theme keeps it', () => {
    type Union =
      | { sizes: { md: number }; grid: { cols: number }; $modes: { sizes: 'asIs'; grid: 'val' } }
      | { sizes: { md: number }; grid: { cols: number }; $modes: { sizes: 'asIs' } }
    expectTypeOf<ThemeRefs<Union>['sizes']['md']>().toEqualTypeOf<number>()
    expectTypeOf<ThemeRefs<Union>['grid']['cols']>().toEqualTypeOf<number | Ref>()
  })

  it('reads a mode below a path from $modes, at any depth, beside a part that is kept', () => {
    const deep = { a: { b: { c: { d: { e: { f: { g: 'x', h: 1 }, k: 2 }, m: 3 } } } } }
    const theme = {
      zIndex: { modal: 10 },
      sizes: { a: 1, b: { c: 2 } },
      deep,
      $modes: {
        zIndex: 'val',
        sizes: 'asIs',
        'deep.a.b.c.d.e.f': 'val',
        'deep.a.b.c.d.e.k': 'asIs',
      },
    } as const
    type Refs = ThemeRefs<typeof theme>
    expectTypeOf<Refs['zIndex']['modal']>().toEqualTypeOf<10>()
    expectTypeOf<Refs['sizes']['b']['c']>().toEqualTypeOf<2>()
    expectTypeOf<Refs['deep']['a']['b']['c']['d']['e']['f']['g']>().toEqualTypeOf<string>()
    expectTypeOf<Refs['deep']['a']['b']['c']['d']['e']['k']>().toEqualTypeOf<number>()
    expectTypeOf<Refs['deep']['a']['b']['c']['d']['m']>().toEqualTypeOf<Ref>()
  })

  it('relates the references of a theme with no $modes to those of a defineTheme theme', () => {
    const theme = defineTheme({ palette: { primary: '#fff' }, space: [0, 4] })
    type Plain = { palette: { primary: string }; space: number[] }
    expectTypeOf<ThemeRefs<typeof theme>['palette']>().toEqualTypeOf<ThemeRefs<Plain>['palette']>()
    expectTypeOf<ThemeRefs<typeof theme>['space']>().toEqualTypeOf<ThemeRefs<Plain>['space']>()
  })

  it('reads a raw marked theme, one that did not go through defineTheme, as variable', () => {
    const raw = { sizes: asIs({ md: 4 }), tuple: val([1, 2] as const) }
    type Refs = ThemeRefs<typeof raw>
    expectTypeOf<Refs['sizes']['md']>().toEqualTypeOf<Ref>()
    expectTypeOf<Refs['tuple'][0]>().toEqualTypeOf<Ref>()
  })

  it('keeps a marked tuple that defineTheme gives back as a tuple, in the mode of the mark', () => {
    const theme = defineTheme({ pair: val([1, 'a'] as const) })
    expectTypeOf<ThemeRefs<typeof theme>['pair']>().toEqualTypeOf<readonly [1, 'a']>()
  })

  it('reads any as an object whose members are any, and a theme of a union is the union of the references', () => {
    expectTypeOf<ThemeRefs<ReturnType<typeof JSON.parse>>['any']['member']>().toBeAny()
    expectTypeOf<ThemeRefs<{ a: string } | { b: number }>>().toEqualTypeOf<
      { a: Ref } | { b: Ref }
    >()
  })

  it('matches the references that createTokens makes at run time', () => {
    const theme = defineTheme({
      palette: { primary: '#0b57d0', soft: fallback({ tint: '#aaa' }) },
      space: [0, 4],
      zIndex: val({ modal: 10 }),
      breakpoints: { md: '40em' },
      components: { Button: { color: 'red' } },
      flag: true,
      $modes: { 'palette.primary': 'variable' },
    })
    // The expectation is typed as the references: a mismatch between the type and the run time shows as
    // a type error or a failed comparison.
    const expected: ThemeRefs<typeof theme> = {
      palette: {
        primary: 'var(--palette-primary)',
        soft: { tint: 'var(--palette-soft-tint, #aaa)' },
      },
      space: ['var(--space-0)', 'var(--space-1)'],
      zIndex: { modal: 10 },
      breakpoints: { md: '40em' },
      components: { Button: { color: 'red' } },
      flag: true,
      $modes: theme.$modes,
    }
    expect(createTokens(theme).refs).toEqual(expected)
  })
})
