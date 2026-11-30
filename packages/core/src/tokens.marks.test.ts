import { mergeTheme } from './themeInput'
import { asIs, fallback, val, variable } from './tokenMarks'
import { createTokenMemory } from './tokenMode'
import { createTokens, type TokenMode } from './tokens'

const OPTIONS = { prefix: 'u' }

describe('a mark in the theme', () => {
  it('val: the real value is in refs and no variable is declared', () => {
    const theme = { zIndex: val({ modal: 100 }), palette: { primary: '#111' } }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.zIndex).toBe(theme.zIndex)
    expect(refs.palette.primary).toBe('var(--u-palette-primary)')
    expect(declare(theme)).toEqual({ '--u-palette-primary': '#111' })
  })

  it('asIs: the object stays as it is, and its members are never declared', () => {
    const theme = { format: asIs({ fn: () => 'x', size: 12 }), palette: { primary: '#111' } }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.format).toBe(theme.format)
    expect(declare(theme)).toEqual({ '--u-palette-primary': '#111' })
  })

  it('fallback: a variable with the base value as fallback, declared', () => {
    const theme = { palette: fallback({ primary: '#111' }) }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.palette.primary).toBe('var(--u-palette-primary, #111)')
    expect(declare(theme)).toEqual({ '--u-palette-primary': '#111' })
  })

  it('variable: overrides an outer mode, and is the default', () => {
    const theme = asIs({ a: 1, inner: variable({ b: 2 }) })
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.a).toBe(1)
    expect(refs.inner.b).toBe('var(--u-inner-b)')
    expect(declare(theme)).toEqual({ '--u-inner-b': '2' })
    expect(createTokens(variable({ a: 1 }), OPTIONS).refs.a).toBe('var(--u-a)')
  })

  it('covers an array and the objects under it', () => {
    const theme = { list: asIs([{ a: 1 }, 2]), other: [3] }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.list).toBe(theme.list)
    expect(refs.other[0]).toBe('var(--u-other-0)')
    expect(declare(theme)).toEqual({ '--u-other-0': '3' })
  })

  it('a mark on the root covers every key, a rawKeys key included', () => {
    const theme = val({ a: 1, breakpoints: { md: '600px' }, b: variable({ c: 2 }) })
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.a).toBe(1)
    expect(refs.breakpoints).toBe(theme.breakpoints)
    expect(refs.b.c).toBe('var(--u-b-c)')
    expect(declare(theme)).toEqual({ '--u-b-c': '2' })
    const marked = variable({ breakpoints: { md: '1px' } })
    expect(createTokens(marked, OPTIONS).refs.breakpoints.md).toBe('var(--u-breakpoints-md)')
  })

  it('a part of an object that is asIs by rawKeys is found when it has a mark', () => {
    const theme = { components: { Button: { color: 'red', size: variable({ w: 4 }) } } }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.components.Button.color).toBe('red')
    expect(refs.components.Button.size.w).toBe('var(--u-components-button-size-w)')
    expect(declare(theme)).toEqual({ '--u-components-button-size-w': '4' })
  })

  it('a `modes` entry beats a mark on the same path, a deeper mark beats a shorter entry', () => {
    const theme = {
      a: asIs({ x: 1 }),
      b: variable({ y: 2, z: asIs({ w: 3 }) }),
      c: { d: 4 },
      e: { f: variable({ g: 5 }) },
    }
    const { refs } = createTokens(theme, {
      ...OPTIONS,
      modes: { a: 'variable', 'b.z': 'variable', c: 'asIs', e: 'asIs' },
    })
    expect(refs.a.x).toBe('var(--u-a-x)')
    expect(refs.b.z.w).toBe('var(--u-b-z-w)')
    expect(refs.c.d).toBe(4)
    expect(refs.e.f.g).toBe('var(--u-e-f-g)')
  })

  it('a mark beats rawKeys, and rawKeys still works alone', () => {
    const theme = { tokens: { a: 1 }, other: variable({ b: 2 }), more: { c: 3 } }
    const { refs } = createTokens(theme, { ...OPTIONS, rawKeys: ['tokens', 'other'] })
    expect(refs.tokens.a).toBe(1)
    expect(refs.other.b).toBe('var(--u-other-b)')
    expect(refs.more.c).toBe('var(--u-more-c)')
  })

  it('a `modes` pattern and an old name work next to a mark', () => {
    const theme = { t: { x: { size: 1 }, y: variable({ size: 2 }) } }
    const { refs } = createTokens(theme, { ...OPTIONS, modes: { 't.*.size': 'inline' } })
    expect(refs.t.x.size).toBe(1)
    expect(refs.t.y.size).toBe(2)
  })
})

describe('the engine remembers a marked path', () => {
  const base = {
    zIndex: val({ modal: 100 }),
    format: asIs({ size: 1 }),
    palette: { primary: '#111' },
  }

  it('keeps the mode for a later theme without the mark', () => {
    const tokens = createTokens(base, OPTIONS, undefined, createTokenMemory())
    const plain = { zIndex: { modal: 200 }, format: { size: 2 }, palette: { primary: '#222' } }
    expect(tokens.declare(plain)).toEqual({ '--u-palette-primary': '#222' })
    expect(tokens.createView(plain).zIndex.modal).toBe(200)
    expect(tokens.createView(plain).format.size).toBe(2)
  })

  it('a new tokens object of the same memory reads the paths learned before', () => {
    const memory = createTokenMemory()
    createTokens(base, OPTIONS, undefined, memory)
    const next = createTokens({ zIndex: { modal: 5 }, other: 1 }, OPTIONS, undefined, memory)
    expect(next.refs.zIndex.modal).toBe(5)
    expect(next.refs.other).toBe('var(--u-other)')
  })

  it('keeps an asIs object with a variable part inside, for an unmarked copy', () => {
    const marked = asIs({ a: 1, inner: variable({ b: 2 }) })
    const tokens = createTokens(marked, OPTIONS, undefined, createTokenMemory())
    const plain = { a: 3, inner: { b: 4 } }
    expect(tokens.declare(plain)).toEqual({ '--u-inner-b': '4' })
    expect(tokens.createView(plain).a).toBe(3)
    expect(tokens.createView(plain).inner.b).toBe('var(--u-inner-b)')
  })

  it('learns from a theme a provider adds, and keeps it for the next', () => {
    const outer = { palette: { primary: '#111' }, ds: { gap: 1 } }
    const tokens = createTokens(outer, OPTIONS, undefined, createTokenMemory())
    const provided = mergeTheme(outer, { ds: val({ gap: 2 }) })
    expect(tokens.createView(provided).ds.gap).toBe(2)
    expect(tokens.declare({ ds: { gap: 3 } })).toEqual({})
  })

  it('a nested provider theme inherits a mark of the theme above by path', () => {
    const outer = { ds: asIs({ gap: 1, name: 'a' }), palette: { primary: '#111' } }
    const inner = mergeTheme(outer, { ds: { gap: 2 }, palette: { primary: '#222' } })
    const tokens = createTokens(outer, OPTIONS)
    expect(tokens.createView(inner).ds.gap).toBe(2)
    expect(tokens.declare(inner)).toEqual({ '--u-palette-primary': '#222' })
  })

  it('a mark survives a spread and Object.assign of the theme', () => {
    const marked = { ds: asIs({ gap: 1 }) }
    expect(createTokens({ ...marked, extra: 1 }, OPTIONS).refs.ds.gap).toBe(1)
    expect(createTokens(Object.assign({}, marked), OPTIONS).refs.ds.gap).toBe(1)
    expect(createTokens({ ds: { ...marked.ds } }, OPTIONS).refs.ds.gap).toBe(1)
  })

  it('walks an asIs object that refers to itself without end', () => {
    const cyclic: Record<string, unknown> = { a: 1 }
    cyclic.self = cyclic
    const { refs } = createTokens({ components: cyclic, b: 2 }, OPTIONS)
    expect(refs.components).toBe(cyclic)
  })

  it('ends a cycle under a marked part, and leaves the object met again as it is', () => {
    const part = variable({ x: 1 }) as Record<string, unknown>
    part.self = part
    const theme = { part }
    const { refs, declare } = createTokens(theme, OPTIONS)
    const view = refs.part as { x: string; self: unknown }
    expect(view.x).toBe('var(--u-part-x)')
    expect(view.self).toBe(part)
    expect(declare(theme)).toEqual({ '--u-part-x': '1' })
  })

  it('ends a cycle in an asIs object with a variable() part below it', () => {
    const ds = asIs({ n: 1, inner: variable({ b: 2 }) }) as Record<string, unknown>
    ds.self = ds
    const theme = { ds }
    const { refs, declare } = createTokens(theme, OPTIONS)
    const view = refs.ds as { n: number; inner: { b: string }; self: unknown }
    expect(view.n).toBe(1)
    expect(view.inner.b).toBe('var(--u-ds-inner-b)')
    expect(view.self).toBe(ds)
    expect(declare(theme)).toEqual({ '--u-ds-inner-b': '2' })
  })

  it('ends a cycle in an array, and a self-referencing helper object', () => {
    const list: unknown[] = [1]
    list.push(list)
    const helper: Record<string, unknown> = { size: 3 }
    helper.self = helper
    const theme = { list, helper }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.list[0]).toBe('var(--u-list-0)')
    expect(refs.list[1]).toBe(list)
    expect((refs.helper as { self: unknown }).self).toBe(helper)
    expect(declare(theme)).toEqual({ '--u-list-0': '1', '--u-helper-size': '3' })
  })
})

describe('an old mode name', () => {
  it.each([
    ['reference', 'fallback'],
    ['inline', 'val'],
    ['raw', 'asIs'],
  ] as const)('%s gives the output of %s', (old, current) => {
    const theme = { zIndex: { modal: 100 }, palette: { primary: '#111' } }
    const before = createTokens(theme, { ...OPTIONS, modes: { zIndex: old, palette: old } })
    const after = createTokens(theme, { ...OPTIONS, modes: { zIndex: current, palette: current } })
    expect(before.refs).toEqual(after.refs)
    expect(before.declare(theme)).toEqual(after.declare(theme))
  })

  it('rawKeys gives the output of asIs for the same top-level keys', () => {
    const theme = { zIndex: { modal: 100 }, palette: { primary: '#111' } }
    const withKeys = createTokens(theme, { ...OPTIONS, rawKeys: ['zIndex'] })
    const withMode = createTokens(theme, { ...OPTIONS, modes: { zIndex: 'asIs' } })
    expect(withKeys.refs).toEqual(withMode.refs)
    expect(withKeys.declare(theme)).toEqual(withMode.declare(theme))
  })

  it('the new names are modes', () => {
    expectTypeOf<'variable' | 'fallback' | 'val' | 'asIs'>().toExtend<TokenMode>()
    expectTypeOf<'reference' | 'inline' | 'raw'>().toExtend<TokenMode>()
  })
})

describe('a CSS-wide keyword', () => {
  const KEYWORDS = ['inherit', 'initial', 'unset', 'revert', 'revert-layer']

  it.each(KEYWORDS)('is written as itself by default, with no variable: %s', (keyword) => {
    const theme = { text: { color: keyword, size: 'large' } }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.text.color).toBe(keyword)
    expect(refs.text.size).toBe('var(--u-text-size)')
    expect(declare(theme)).toEqual({ '--u-text-size': 'large' })
  })

  it.each(['variable', 'fallback', 'reference'] as const)(
    'is written as itself when %s is asked, and is told about',
    (mode) => {
      const report = vi.fn()
      const theme = { text: { color: ' REVERT-Layer ' } }
      const { refs, declare } = createTokens(theme, { ...OPTIONS, modes: { text: mode } }, report)
      expect(refs.text.color).toBe(' REVERT-Layer ')
      expect(declare(theme)).toEqual({})
      expect(report).toHaveBeenCalledWith('text.color', 'revert-layer', '--u-text-color')
    }
  )

  it('is told about when a mark asked for variable or fallback', () => {
    const report = vi.fn()
    const theme = { a: variable({ x: 'inherit' }), b: fallback({ y: 'unset' }) }
    const { refs } = createTokens(theme, OPTIONS, report)
    expect(refs.a.x).toBe('inherit')
    expect(refs.b.y).toBe('unset')
    expect(report.mock.calls).toEqual([
      ['a.x', 'inherit', '--u-a-x'],
      ['b.y', 'unset', '--u-b-y'],
    ])
  })

  it('is not told about by default, with val or asIs, or under a kept parent', () => {
    const report = vi.fn()
    const theme = { a: { x: 'inherit' }, b: val({ y: 'unset' }), c: asIs({ z: 'initial' }) }
    const { refs } = createTokens(theme, OPTIONS, report)
    expect(refs.a.x).toBe('inherit')
    expect(refs.b).toBe(theme.b)
    expect(refs.c).toBe(theme.c)
    expect(report).not.toHaveBeenCalled()
  })

  it('is written as itself with a mark and no reporter', () => {
    const theme = { a: variable({ x: 'inherit' }) }
    expect(createTokens(theme, OPTIONS).refs.a.x).toBe('inherit')
  })

  it('inside a longer value or another word is a value like any other', () => {
    const theme = { a: 'inherit 1px', b: 'inherited', c: 'unset!' }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs).toEqual({ a: 'var(--u-a)', b: 'var(--u-b)', c: 'var(--u-c)' })
    expect(Object.keys(declare(theme))).toEqual(['--u-a', '--u-b', '--u-c'])
  })

  it('a number is never a keyword', () => {
    expect(createTokens({ a: 0 }, OPTIONS).refs.a).toBe('var(--u-a)')
  })
})
