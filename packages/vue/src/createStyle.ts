import { computed, inject, type ComputedRef } from 'vue'
import {
  type Cache,
  type Engine,
  globalStyles,
  isThemedSheet,
  type SheetEntries,
} from '@umber-style/core'
import {
  applyEntries,
  createCssEntry,
  createSheetCreator,
  createStyleEngine,
  readThemeOrEmpty,
} from '@umber-style/core/internal'
import { injectCache } from './CacheProvider'
import { createGlobal } from './Global'
import { holdRenderedTheme } from './hydratedTheme'
import { createStyled } from './styled'
import { createThemeKeys, createThemeProvider, createThemeScope } from './ThemeProvider'
import type { Style, StyleOptions } from './types'
import { createUseCache } from './useCache'
import { createUseStyleValue } from './useStyleValue'

export type { StyleOptions } from './types'

/** Makes the Vue styling over an engine: `styled`, sheets, the theme provider and `useTheme`. */
export function bindEngine<T extends object>(engine: Engine<T>): Style<T> {
  const keys = createThemeKeys<T>()
  const { ThemeScope, useThemeClass } = createThemeScope(keys)
  /** The theme where no provider is above: the base theme given on purpose, or the empty theme; never one that a provider gave the engine. */
  const readOwnTheme = () => readThemeOrEmpty(engine.givenTheme)

  // In a component that hydrates late, the theme that the server rendered until it has mounted.
  const useTheme = (): ComputedRef<T> =>
    (holdRenderedTheme(
      inject(keys.theme, null),
      inject(keys.rendered, undefined),
      'theme'
    ) as ComputedRef<T> | null) ?? computed(readOwnTheme)

  // The view of the theme of the nearest provider: references for tokens, real raw values. Under a cache
  // provider (`cache`), the view of the engine over its cache, whose references name its variables.
  const useThemeView = (cache?: Cache) => {
    const local = cache === undefined ? engine : engine.withCache(cache)
    if (local === engine) {
      return inject(keys.view, null)?.value ?? engine.createThemeView(readOwnTheme())
    }
    return local.createThemeView(inject(keys.theme, null)?.value ?? readOwnTheme())
  }

  // An object sheet is its own entries: it reads no theme. Under a cache provider the entries are those
  // of the engine over its cache, for the same styles, so that what uses them writes there.
  const useStyle = ((sheet: object) => {
    const cache = injectCache()
    const entries = (
      isThemedSheet(sheet) ? sheet.resolve(useThemeView(cache)) : sheet
    ) as SheetEntries<string>
    return cache === undefined ? entries : engine.withCache(cache).adoptSheet(entries)
  }) as Style<T>['useStyle']

  return {
    engine,
    cache: engine.cache,
    styled: createStyled(engine, useThemeView) as Style<T>['styled'],
    // Vue merges the objects of a list into one, so the key of a handle is kept, and found again by its id.
    StyleSheet: {
      create: createSheetCreator(engine, useStyle, true) as Style<T>['StyleSheet']['create'],
    },
    useStyle,
    useStyleValue: createUseStyleValue(() => engine.cache),
    useCache: createUseCache(() => engine.cache),
    // The class is made in the cache of the entries: under a cache provider, those of `useStyle`.
    apply: (...entries) => applyEntries(engine, entries, 'class'),
    css: ((...args: unknown[]) => createCssEntry(engine.cache, args)) as Style<T>['css'],
    ThemeProvider: createThemeProvider(engine, keys),
    ThemeScope,
    useTheme,
    useThemeClass,
    themeClass: engine.themeClass,
    when: engine.when,
    whenScheme: engine.whenScheme,
    keyframes: engine.keyframes as Style<T>['keyframes'],
    globalStyles: globalStyles as Style<T>['globalStyles'],
    Global: createGlobal(engine, keys) as Style<T>['Global'],
  }
}

/** Makes the Vue styling of one theme shape, apart from the default one: its own engine, or the one given. */
export function createStyle<T extends object>(theme: T, options: StyleOptions<T> = {}): Style<T> {
  return bindEngine(createStyleEngine(theme, options))
}
