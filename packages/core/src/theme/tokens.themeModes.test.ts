import { defineTheme } from './defineTheme'
import { mergeTheme } from './themeInput'
import { asIs, val, variable } from './tokenMarks'
import { createTokens, type DeepPartial, type TokenMode } from './tokens'

const OPTIONS = { prefix: 'u' }

describe('the $modes of a theme', () => {
  it('val: the real value is in refs and no variable is declared', () => {
    const theme = {
      $modes: { zIndex: 'val' },
      zIndex: { modal: 100 },
      palette: { primary: '#111' },
    }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.zIndex).toBe(theme.zIndex)
    expect(refs.palette.primary).toBe('var(--u-palette-primary)')
    expect(declare(theme)).toEqual({ '--u-palette-primary': '#111' })
  })

  it('asIs: the object stays as it is, and its members are never declared', () => {
    const theme = {
      $modes: { format: 'asIs' },
      format: { fn: () => 'x', size: 12 },
      palette: { primary: '#111' },
    }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.format).toBe(theme.format)
    expect(declare(theme)).toEqual({ '--u-palette-primary': '#111' })
  })

  it('fallback: a variable with the base value as fallback, declared', () => {
    const theme = { $modes: { palette: 'fallback' }, palette: { primary: '#111' } }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.palette.primary).toBe('var(--u-palette-primary, #111)')
    expect(declare(theme)).toEqual({ '--u-palette-primary': '#111' })
  })

  it('variable: overrides an outer mode, and is the default', () => {
    const theme = { $modes: { '': 'asIs', inner: 'variable' }, a: 1, inner: { b: 2 } }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.a).toBe(1)
    expect(refs.inner.b).toBe('var(--u-inner-b)')
    expect(declare(theme)).toEqual({ '--u-inner-b': '2' })
    expect(createTokens({ $modes: { a: 'variable' }, a: 1 }, OPTIONS).refs.a).toBe('var(--u-a)')
  })

  it('covers an array and the objects under it, by the path of its index', () => {
    const theme = { $modes: { list: 'asIs', 'other.1': 'val' }, list: [{ a: 1 }, 2], other: [3, 4] }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.list).toBe(theme.list)
    expect(refs.other[0]).toBe('var(--u-other-0)')
    expect(refs.other[1]).toBe(4)
    expect(declare(theme)).toEqual({ '--u-other-0': '3' })
  })

  it('the empty path covers every key, a rawKeys key included', () => {
    const theme = {
      $modes: { '': 'val', b: 'variable' },
      a: 1,
      breakpoints: { md: '600px' },
      b: { c: 2 },
    }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.a).toBe(1)
    expect(refs.breakpoints).toBe(theme.breakpoints)
    expect(refs.b.c).toBe('var(--u-b-c)')
    expect(declare(theme)).toEqual({ '--u-b-c': '2' })
    const marked = { $modes: { '': 'variable' }, breakpoints: { md: '1px' } }
    expect(createTokens(marked, OPTIONS).refs.breakpoints.md).toBe('var(--u-breakpoints-md)')
  })

  it('a part of an object that is asIs by rawKeys is found when it has a mode', () => {
    const theme = {
      $modes: { 'components.Button.size': 'variable' },
      components: { Button: { color: 'red', size: { w: 4 } } },
    }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.components.Button.color).toBe('red')
    expect(refs.components.Button.size.w).toBe('var(--u-components-button-size-w)')
    expect(declare(theme)).toEqual({ '--u-components-button-size-w': '4' })
  })

  it('the longest path wins', () => {
    const theme = {
      $modes: { a: 'asIs', 'a.x': 'variable', b: 'variable', 'b.z': 'asIs' },
      a: { x: { n: 1 }, y: { n: 2 } },
      b: { y: 2, z: { w: 3 } },
    }
    const { refs } = createTokens(theme, OPTIONS)
    expect(refs.a.x.n).toBe('var(--u-a-x-n)')
    expect(refs.a.y.n).toBe(2)
    expect(refs.b.y).toBe('var(--u-b-y)')
    expect(refs.b.z.w).toBe(3)
  })

  it('a $modes entry beats a `modes` entry on the same path, a deeper `modes` entry beats a shorter $modes one', () => {
    const theme = {
      $modes: { a: 'asIs', b: 'variable', 'c.d': 'variable' },
      a: { x: 1 },
      b: { y: 2, z: { w: 3 } },
      c: { d: 4 },
      e: { f: 5 },
    }
    const { refs } = createTokens(theme, {
      ...OPTIONS,
      modes: { a: 'variable', 'b.z': 'asIs', c: 'asIs', e: 'asIs' },
    })
    expect(refs.a.x).toBe(1)
    expect(refs.b.y).toBe('var(--u-b-y)')
    expect(refs.b.z.w).toBe(3)
    expect(refs.c.d).toBe('var(--u-c-d)')
    expect(refs.e.f).toBe(5)
  })

  it('a $modes entry beats rawKeys, and rawKeys still works alone', () => {
    const theme = {
      $modes: { other: 'variable' },
      tokens: { a: 1 },
      other: { b: 2 },
      more: { c: 3 },
    }
    const { refs } = createTokens(theme, { ...OPTIONS, rawKeys: ['tokens', 'other'] })
    expect(refs.tokens.a).toBe(1)
    expect(refs.other.b).toBe('var(--u-other-b)')
    expect(refs.more.c).toBe('var(--u-more-c)')
  })

  it('takes a pattern and an old name next to an exact path', () => {
    const theme = {
      $modes: { 't.*.size': 'inline', 't.y.size': 'raw', 'u.*': 'reference' },
      t: { x: { size: 1 }, y: { size: 2 }, z: { size: 3 } },
      u: { a: 'red' },
    }
    const { refs } = createTokens(theme, OPTIONS)
    expect(refs.t.x.size).toBe(1)
    expect(refs.t.y.size).toBe(2)
    expect(refs.t.z.size).toBe(3)
    expect(refs.u.a).toBe('var(--u-u-a, red)')
  })

  it('a leaf where a pattern below its parent could match is still its mode, and a fallback with no base value has no fallback', () => {
    const theme = {
      $modes: { 'a.*.x': 'variable', a: 'val', extra: 'fallback' },
      a: { k: 'red', m: { x: 'blue', y: 'green' } },
    }
    const { refs, declare, createView } = createTokens(theme, OPTIONS)
    expect(refs.a.k).toBe('red')
    expect(refs.a.m.x).toBe('var(--u-a-m-x)')
    expect(refs.a.m.y).toBe('green')
    expect(declare(theme)).toEqual({ '--u-a-m-x': 'blue' })
    const other = { ...theme, extra: { z: 1 } }
    expect((createView(other as never) as typeof other).extra.z).toBe('var(--u-extra-z)')
  })

  it('an entry that is no mode is not read', () => {
    const theme = { $modes: { a: 'asis', b: 3, c: 'val' }, a: { x: 1 }, b: { y: 2 }, c: { z: 3 } }
    const { refs } = createTokens(theme, OPTIONS)
    expect(refs.a.x).toBe('var(--u-a-x)')
    expect(refs.b.y).toBe('var(--u-b-y)')
    expect(refs.c.z).toBe(3)
  })

  it('reads a theme it did not make: a spread, a JSON round trip and a structured clone keep the modes', () => {
    const theme = { $modes: { ds: 'asIs' }, ds: { gap: 1 }, palette: { primary: '#111' } }
    for (const copy of [
      { ...theme, extra: 1 },
      JSON.parse(JSON.stringify(theme)) as typeof theme,
      structuredClone(theme),
    ]) {
      const { refs, declare } = createTokens(copy, OPTIONS)
      expect(refs.ds.gap).toBe(1)
      expect(Object.keys(declare(copy))).not.toContain('--u-ds-gap')
    }
  })
})

describe('$modes is data, not a token', () => {
  const theme = { $modes: { zIndex: 'val' }, zIndex: { modal: 100 }, palette: { primary: '#111' } }

  it('is never declared, and refs holds it as it is', () => {
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.$modes).toBe(theme.$modes)
    expect(declare(theme)).toEqual({ '--u-palette-primary': '#111' })
    expect(
      createTokens({ $modes: { a: 'variable' }, a: 1 }, OPTIONS).findNames(['$modes'])
    ).toEqual([])
  })

  it('is not walked even under a mode that would write it as a variable', () => {
    const tokens = createTokens({ $modes: { '': 'variable', a: 'variable' }, a: 1 }, OPTIONS)
    expect(Object.keys(tokens.declare({ $modes: { a: 'variable' }, a: 1 }))).toEqual(['--u-a'])
    expect(tokens.refs.$modes).toEqual({ '': 'variable', a: 'variable' })
  })

  it('is a key like any other below the top of the theme', () => {
    const { refs } = createTokens({ nested: { $modes: 'x' } }, OPTIONS)
    expect(refs.nested.$modes).toBe('var(--u-nested--modes)')
  })

  it('is not changed by the walk of the theme that holds it', () => {
    const modes = { zIndex: 'val' }
    const own = { $modes: modes, zIndex: { modal: 100 } }
    createTokens(own, OPTIONS).createView(own)
    expect(own.$modes).toBe(modes)
    expect(modes).toEqual({ zIndex: 'val' })
  })
})

describe('the $modes of another theme', () => {
  const base: {
    $modes: Record<string, string>
    ds: { gap: number; inner: { color: string } }
    palette: { primary: string }
  } = {
    $modes: { ds: 'asIs', 'ds.inner': 'variable' },
    ds: { gap: 1, inner: { color: '#111' } },
    palette: { primary: '#111' },
  }

  it('a partial theme without $modes is read with those of the base theme', () => {
    const tokens = createTokens(base, OPTIONS)
    const partial = { ds: { gap: 2, inner: { color: '#222' } }, palette: { primary: '#222' } }
    expect(tokens.declare(partial)).toEqual({
      '--u-ds-inner-color': '#222',
      '--u-palette-primary': '#222',
    })
  })

  it('a theme adds its $modes to those of the base theme, path by path, and wins on a path both have', () => {
    const tokens = createTokens(base, OPTIONS)
    const provided = mergeTheme(base, { $modes: { 'ds.inner': 'val', palette: 'asIs' } } as never)
    const view = tokens.createView(provided)
    expect(view.ds.gap).toBe(1)
    expect(view.ds.inner.color).toBe('#111')
    expect(view.palette.primary).toBe('#111')
    expect(tokens.declare(provided)).toEqual({})
    // The base theme is read as before.
    expect(tokens.refs.ds.inner.color).toBe('var(--u-ds-inner-color)')
  })

  it('the same $modes object is read once: its table is the one of the first read', () => {
    const tokens = createTokens(base, OPTIONS)
    const modes = { palette: 'asIs' }
    const first = { ...base, $modes: modes, palette: { primary: '#222' } }
    const second = { ...base, $modes: modes, palette: { primary: '#333' } }
    expect(tokens.createView(first).palette.primary).toBe('#222')
    expect(tokens.createView(second).palette.primary).toBe('#333')
    expect(tokens.declare(second)).toEqual({ '--u-ds-inner-color': '#111' })
  })

  it('a nested theme made by a merge reads the mode of the theme above by path', () => {
    const inner = mergeTheme(base, { ds: { gap: 2 }, palette: { primary: '#222' } })
    const tokens = createTokens(base, OPTIONS)
    expect(tokens.createView(inner).ds.gap).toBe(2)
    expect(tokens.declare(inner)).toEqual({
      '--u-ds-inner-color': '#111',
      '--u-palette-primary': '#222',
    })
  })
})

describe('a mark that defineTheme did not turn into $modes', () => {
  it('is ignored: the path keeps the mode it has without it', () => {
    const theme = { zIndex: val({ modal: 100 }), format: asIs({ size: 1 }), a: variable({ b: 2 }) }
    const { refs, declare } = createTokens(theme, OPTIONS)
    expect(refs.zIndex.modal).toBe('var(--u-z-index-modal)')
    expect(refs.format.size).toBe('var(--u-format-size)')
    expect(declare(theme)).toEqual({
      '--u-z-index-modal': '100',
      '--u-format-size': '1',
      '--u-a-b': '2',
    })
  })

  it('is told about with its path and mode, wherever the walk reads it', () => {
    const report = vi.fn()
    const theme = {
      zIndex: val({ modal: 100 }),
      list: [asIs([1])],
      deep: { settings: asIs({ x: 1 }) },
      palette: { primary: '#111' },
    }
    createTokens(theme, OPTIONS, undefined, report)
    const told = report.mock.calls.map(([path, mode]) => `${path}:${mode}`)
    expect(told).toContain('zIndex:val')
    expect(told).toContain('list.0:asIs')
    expect(told).toContain('deep.settings:asIs')
    expect(told).not.toContain('palette:variable')
  })

  it('is told about on the root by the empty path, and also under a kept part', () => {
    const report = vi.fn()
    createTokens(val({ a: 1 }), OPTIONS, undefined, report)
    expect(report).toHaveBeenCalledWith('', 'val')
    const kept = vi.fn()
    createTokens({ breakpoints: asIs({ md: 1 }) }, OPTIONS, undefined, kept)
    expect(kept).toHaveBeenCalledWith('breakpoints', 'asIs')
  })

  it('is not told about with no reporter, and a theme that went through defineTheme has none', () => {
    expect(createTokens({ a: val({ b: 1 }) }, OPTIONS).refs.a.b).toBe('var(--u-a-b)')
  })
})

describe('a cycle', () => {
  it('walks an asIs object that refers to itself without end', () => {
    const cyclic: Record<string, unknown> = { a: 1 }
    cyclic.self = cyclic
    const { refs } = createTokens({ components: cyclic, b: 2 }, OPTIONS)
    expect(refs.components).toBe(cyclic)
  })

  it('ends a cycle under a part with a mode, and leaves the object met again as it is', () => {
    const part: Record<string, unknown> = { x: 1 }
    part.self = part
    const theme = { $modes: { part: 'variable' }, part }
    const { refs, declare } = createTokens(theme, OPTIONS)
    const view = refs.part as { x: string; self: unknown }
    expect(view.x).toBe('var(--u-part-x)')
    expect(view.self).toBe(part)
    expect(declare(theme)).toEqual({ '--u-part-x': '1' })
  })

  it('ends a cycle in an asIs object with a variable part below it', () => {
    const ds: Record<string, unknown> = { n: 1, inner: { b: 2 } }
    ds.self = ds
    const theme = { $modes: { ds: 'asIs', 'ds.inner': 'variable' }, ds }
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
    const inModes = createTokens(
      { $modes: { zIndex: old, palette: old }, ...theme },
      { ...OPTIONS }
    )
    expect(before.refs).toEqual(after.refs)
    expect(before.declare(theme)).toEqual(after.declare(theme))
    expect(inModes.declare(theme)).toEqual(after.declare(theme))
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

  it('is told about when $modes asked for variable or fallback', () => {
    const report = vi.fn()
    const theme = {
      $modes: { a: 'variable', b: 'fallback' },
      a: { x: 'inherit' },
      b: { y: 'unset' },
    }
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
    const theme = {
      $modes: { b: 'val', c: 'asIs' },
      a: { x: 'inherit' },
      b: { y: 'unset' },
      c: { z: 'initial' },
    }
    const { refs } = createTokens(theme, OPTIONS, report)
    expect(refs.a.x).toBe('inherit')
    expect(refs.b).toBe(theme.b)
    expect(refs.c).toBe(theme.c)
    expect(report).not.toHaveBeenCalled()
  })

  it('is written as itself with a mode and no reporter', () => {
    const theme = { $modes: { a: 'variable' }, a: { x: 'inherit' } }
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

  it('lets the $modes of a partial theme give a path that a mark set another mode', () => {
    const marked = defineTheme({ sizes: asIs({ md: 4 }) })
    const partial: DeepPartial<typeof marked> = { $modes: { sizes: 'val' } }
    expectTypeOf(partial.$modes?.sizes).toEqualTypeOf<TokenMode | undefined>()
  })
})
