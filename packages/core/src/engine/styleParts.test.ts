import { createEngine, createLazyEngine } from './createEngine'
import {
  applyEntries,
  createScopeClassName,
  createSheetCreator,
  createStyleEngine,
  insertGlobalSets,
} from './styleParts'
import type { GlobalRules } from '../cache'
import { isThemedEntry, readThemedSource, type SheetEntry } from '../sheet'

const theme = { space: { 1: '4px' } }

describe('insertGlobalSets', () => {
  it('writes each set in order as a rendered rule, and releases them all', () => {
    const releases = [vi.fn(), vi.fn()]
    const insertGlobal = vi.fn((_set: GlobalRules) => releases[insertGlobal.mock.calls.length - 1])
    const sets = [{ id: 'a' }, { id: 'b' }] as unknown as GlobalRules[]
    const release = insertGlobalSets({ cache: { insertGlobal } as never }, sets)
    expect(insertGlobal.mock.calls).toEqual([
      [sets[0], { isRendered: true }],
      [sets[1], { isRendered: true }],
    ])
    expect(releases[0]).not.toHaveBeenCalled()
    release()
    expect(releases[0]).toHaveBeenCalledTimes(1)
    expect(releases[1]).toHaveBeenCalledTimes(1)
  })

  it('writes nothing for no sets', () => {
    expect(() => insertGlobalSets(createEngine(theme), [])()).not.toThrow()
  })
})

describe('createStyleEngine', () => {
  it('makes an engine with the theme as its base theme', () => {
    const engine = createStyleEngine(theme, {})
    expect(engine.givenTheme).toBe(theme)
  })

  it('takes the engine it is given, and leaves the base theme it has', () => {
    const given = createEngine(theme)
    expect(createStyleEngine({ other: 2 }, { engine: given as never })).toBe(given)
    expect(given.givenTheme).toBe(theme)
  })

  it('gives a given engine with no base theme the theme', () => {
    const lazy = createLazyEngine<typeof theme>()
    expect(createStyleEngine(theme, { engine: lazy })).toBe(lazy)
    expect(lazy.givenTheme).toBe(theme)
  })
})

describe('createSheetCreator', () => {
  const useStyle = vi.fn((sheet: { resolve(): Record<string, SheetEntry> }) => sheet.resolve())

  it('gives the entries of an object sheet', () => {
    const engine = createEngine(theme)
    const entries = createSheetCreator(engine, useStyle as never)({ box: { margin: 1 } }) as Record<
      string,
      SheetEntry
    >
    expect(entries.box.className).toMatch(/^css-/)
  })

  it('gives a sheet of a function of the theme handles that read their entry through useStyle', () => {
    const engine = createEngine(theme)
    const create = createSheetCreator(engine, useStyle as never)
    const sheet = create(() => ({ box: { margin: 1 } })) as Record<string, SheetEntry>
    expect(isThemedEntry(sheet.box)).toBe(true)
    expect(useStyle).not.toHaveBeenCalled()
    const entry = readThemedSource(sheet.box)?.read() as SheetEntry
    expect(useStyle).toHaveBeenCalledTimes(1)
    expect(entry.className).toMatch(/^css-/)
  })

  it('keeps the key of a handle when the binding merges the objects of a list', () => {
    const engine = createEngine(theme)
    const handle = (isMerged?: boolean) =>
      (
        createSheetCreator(engine, useStyle as never, isMerged)(() => ({ box: { margin: 1 } })) as {
          box: object
        }
      ).box
    expect(Object.values(handle(true))).toEqual([null])
    expect(() => Object.values(handle())).toThrow(TypeError)
  })
})

describe('applyEntries', () => {
  it('gives the class of the entries in the attribute asked for', () => {
    const engine = createEngine(theme)
    const { box } = engine.createSheet({ box: { margin: 1 } })
    const { className } = applyEntries(engine, [box], 'className')
    expect(className).toBe(engine.cache.css(box))
    expect(applyEntries(engine, [box], 'class')).toEqual({ class: className })
  })

  it('gives undefined for no class', () => {
    expect(applyEntries(createEngine(theme), [], 'class')).toEqual({ class: undefined })
  })

  it('makes the class in the cache of the entries', () => {
    const other = createEngine(theme)
    const { box } = other.createSheet({ box: { margin: 1 } })
    const css = vi.spyOn(other.cache, 'css')
    applyEntries(createEngine(theme), [box], 'className')
    expect(css).toHaveBeenCalledWith(box)
  })

  it('throws for a handle of a sheet made from a function of the theme', () => {
    const engine = createEngine(theme)
    const { box } = createSheetCreator(
      engine,
      vi.fn() as never
    )(() => ({ box: { margin: 1 } })) as {
      box: SheetEntry
    }
    expect(() => applyEntries(engine, [box], 'className')).toThrow(TypeError)
  })
})

describe('createScopeClassName', () => {
  it('joins the theme class, the merged theme class, the scope class and the class of the app', () => {
    const engine = createEngine({ a: 1, b: 2 })
    const given = { a: 5 }
    const nested = { a: 5, b: 6 }
    const name = createScopeClassName(engine, given, nested, undefined, 'mine')
    expect(name).toBe(
      [engine.themeClass(given), engine.themeId(nested), engine.scopeClass(), 'mine'].join(' ')
    )
  })

  it('leaves the merged theme class out when the theme class already starts with it', () => {
    const engine = createEngine({ a: 1 })
    const given = { a: 5 }
    expect(createScopeClassName(engine, given, given, 'dark')).toBe(
      [engine.themeClass(given, 'dark'), engine.scopeClass()].join(' ')
    )
  })
})
