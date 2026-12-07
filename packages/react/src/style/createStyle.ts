import {
  type Cache,
  type ColorScheme,
  type DeepPartial,
  type Engine,
  globalStyles,
  type GlobalRules,
  isThemedSheet,
  type SheetEntries,
} from '@umber-style/core'
import {
  applyEntries,
  createCssEntry,
  createSheetCreator,
  createStyleEngine,
} from '@umber-style/core/internal'
import type { ReactElement } from 'react'
import { useProvidedCache } from '../cache'
import { createGlobal } from '../global'
import {
  readPrefixStyle,
  createThemeProvider,
  createThemeValue,
  type ThemeContexts,
} from '../theme'
import {
  collectGlobalTexts,
  collectStyleTexts,
  createGlobalElements,
  createGlobalMarkerElements,
  createStampElement,
  createStyleElements,
  registerTexts,
  type StyleRegistryStore,
} from '../server'
import { createStyled } from '../styled'
import { createWrappers } from './createWrappers'
import type { ServerStyleOptions, StyleOptions, WebStyle } from '../types'
import { createUseCache, createUseStyleValue } from '../hooks'

export type { StyleOptions } from '../types'

/**
 * The place of the style elements of a styled element in the browser, the same list for every element
 * and render: React only reads a list it is given, and keeps the fragment it made for this one without
 * rendering it again (its props are the same object).
 */
const NO_STYLE_ELEMENTS: readonly ReactElement[] = Object.freeze([])

/** The contexts of the prefix of `engine`, which every style of that prefix shares; this engine's base theme is the one a provider of the server build merges over, unless another style of the prefix gave one. */
function readSharedContexts<T>(engine: Engine<T>): ThemeContexts<T> {
  const shared = readPrefixStyle(engine.cache.prefix)
  shared.holder ??= engine
  return shared.contexts as ThemeContexts<T>
}

/** Makes the React styling over an engine: `styled`, sheets, the theme provider and `useTheme`; `contexts` are those of its prefix unless given. */
export function bindEngine<T extends object>(
  engine: Engine<T>,
  { hasServerStyleElements = true }: ServerStyleOptions = {},
  contexts: ThemeContexts<T> = readSharedContexts(engine)
): WebStyle<T> {
  const { useTheme, useThemeView, useThemeClass, ThemeScope } = createThemeValue(engine, contexts)

  // Where there is no document (a server render), the style of a class is sent as style elements; not
  // under a cache provider (`cache`), whose rules the app sends itself.
  const hasStyleElements = () => hasServerStyleElements && typeof document === 'undefined'
  // The style elements of the classes in `className`; under a `StyleRegistry` none, and their texts go to
  // the registry, with the nonce of the cache.
  const sendStyleElements = (className: string, registry?: StyleRegistryStore): ReactElement[] => {
    if (registry === undefined) return createStyleElements(engine.cache, className)
    const { cache } = engine
    registerTexts(registry, cache.prefix, collectStyleTexts(cache, className), cache.nonce)
    return []
  }
  // Where they are sent, an element has a place for them in the browser too, an empty list there, so that
  // both render the same tree; undefined where it has none.
  const renderStyleElements = (className: string, cache?: Cache, registry?: StyleRegistryStore) => {
    if (cache !== undefined || !hasServerStyleElements) return undefined
    return hasStyleElements() ? sendStyleElements(className, registry) : NO_STYLE_ELEMENTS
  }
  // The style elements of global rules where they are sent, or the marker that names them; under a
  // `StyleRegistry` none, and their texts go to the registry.
  const renderGlobalElements = (
    sets: readonly GlobalRules[],
    cache: Cache | undefined,
    registry: StyleRegistryStore | undefined
  ): ReactElement[] => {
    if (cache !== undefined || !hasStyleElements()) {
      return createGlobalMarkerElements(cache ?? engine.cache, sets)
    }
    if (registry === undefined) return createGlobalElements(engine.cache, sets)
    const { prefix, nonce } = engine.cache
    registerTexts(registry, prefix, collectGlobalTexts(engine.cache, sets), nonce)
    return []
  }

  const themeClass = (partial: DeepPartial<T>, colorScheme?: ColorScheme) =>
    engine.themeClass(partial, colorScheme)

  // The context is read first, for every sheet, so that the hooks of a component never change; an object
  // sheet is its own entries and uses no theme. Under a cache provider the entries are those of the
  // engine over its cache, for the same styles, so that what uses them writes there.
  const useStyle = ((sheet: object) => {
    const cache = useProvidedCache()
    const view = useThemeView(cache)
    const entries = (isThemedSheet(sheet) ? sheet.resolve(view) : sheet) as SheetEntries<string>
    return cache === undefined ? entries : engine.withCache(cache).adoptSheet(entries)
  }) as WebStyle<T>['useStyle']

  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  return {
    engine,
    cache: engine.cache,
    styled: createStyled(engine, useThemeView, renderStyleElements),
    // `sheet.card` is a handle that a styled component resolves with `useStyle`, under its provider.
    StyleSheet: {
      create: createSheetCreator(engine, useStyle) as WebStyle<T>['StyleSheet']['create'],
    },
    useStyle,
    withStyle: withStyle as WebStyle<T>['withStyle'],
    useStyleValue: createUseStyleValue(() => engine.cache),
    useCache: createUseCache(() => engine.cache),
    // The class is made in the cache of the entries: under a cache provider, the entries of `useStyle`
    // are that cache's.
    apply: (...entries) => applyEntries(engine, entries, 'className'),
    css: ((...args: unknown[]) => createCssEntry(engine.cache, args)) as WebStyle<T>['css'],
    ThemeProvider: createThemeProvider({
      engine,
      contexts,
      hasServerStyleElements,
      getServerStyle: () =>
        hasStyleElements()
          ? {
              createStyleElements: sendStyleElements,
              createStamp: () => createStampElement(engine.cache),
            }
          : undefined,
    }),
    ThemeScope,
    ThemeContext: contexts.ThemeContext,
    useTheme,
    withTheme: withTheme as WebStyle<T>['withTheme'],
    useThemeClass,
    themeClass,
    when: engine.when,
    whenScheme: engine.whenScheme,
    keyframes: engine.keyframes as WebStyle<T>['keyframes'],
    globalStyles: globalStyles as WebStyle<T>['globalStyles'],
    // A server render sends the style elements of the sets, or, where it sends none, the marker that
    // names them in the markup, with the prefix of the cache that holds them.
    Global: createGlobal(engine, useThemeView, renderGlobalElements) as WebStyle<T>['Global'],
  }
}

/** Makes the React styling of one theme shape, apart from the default one: its own engine, or the one given. */
export function createStyle<T extends object>(
  theme: T,
  options: StyleOptions<T> = {}
): WebStyle<T> {
  return bindEngine(createStyleEngine(theme, options), options)
}
