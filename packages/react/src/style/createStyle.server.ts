import {
  isDevelopment,
  type ColorScheme,
  type DeepPartial,
  type Engine,
  globalStyles,
  isThemedSheet,
} from '@umber-style/core'
import {
  createCssEntry,
  createSheetCreator,
  createStyleEngine,
  readThemeOrEmpty,
  rejectThemedEntries,
} from '@umber-style/core/internal'
import { createWrappers } from './createWrappers'
import { createGlobal } from '../global/index.server'
import {
  createStyleSender,
  createNonceReader,
  createRequestSlot,
  type CacheFunction,
} from '../server/index.server'
import { createStyled } from '../styled/index.server'
import { createThemeProvider } from '../theme/index.server'
import type { ServerStyle, StyleOptions } from '../types'
import { createServerStyleValue } from '../hooks/index.server'

export type { StyleOptions } from '../types'

/** Makes the styling for server components over an engine; `cache` makes the slot of a request, `React.cache` unless a test gives one. */
export function bindEngine<T extends object>(
  engine: Engine<T>,
  cache?: CacheFunction
): ServerStyle<T> {
  // The theme of the first provider of the request, and whether one has rendered.
  const readFirstSlot = createRequestSlot<DeepPartial<T> | undefined>(undefined, cache)
  // The nonce of the request's style elements: the cache's, or the answer of the source the app registered.
  const readNonce = createNonceReader(() => engine.cache.nonce, cache)
  // What every component sends its style texts with: hoisted elements, or `NonceStyles` in inline mode.
  const sendStyles = createStyleSender(engine.cache, cache)
  let hasWarned = false

  const readBaseTheme = (): T => readThemeOrEmpty(engine.givenTheme)

  /**
   * The base theme: the one given to `createStyle(theme)` or `configure({ theme })`, the same in every
   * render of every request, whatever providers render. With none, an empty object, and one warning in
   * development. A server component cannot see the providers above it: what needs the nearest theme's
   * values is a client component, whose `useTheme()` reads them.
   */
  const useTheme = (): T => {
    if (engine.givenTheme === undefined && !hasWarned && isDevelopment()) {
      hasWarned = true
      console.warn(
        `[${engine.cache.prefix}] useTheme() in a server component returns the base theme, and there is none: give the theme to createStyle(theme) or configure({ theme }) to read it in server components. It returns an empty object.`
      )
    }
    return readBaseTheme()
  }

  // The theme whose view function styles read: the given base theme. With none, the theme of the first
  // provider of the request gives the shape (tokens are references either way), else there is none.
  const readViewTheme = (): T =>
    readThemeOrEmpty(engine.givenTheme ?? (readFirstSlot().current as T | undefined))

  const themeClass = (partial: DeepPartial<T>, colorScheme?: ColorScheme) =>
    engine.themeClass(partial, colorScheme)

  // An object sheet is its own entries: it reads no theme, so it works with none.
  const useStyle = ((sheet: object) =>
    isThemedSheet(sheet)
      ? sheet.resolve(engine.createThemeView(readViewTheme()))
      : sheet) as ServerStyle<T>['useStyle']

  // The plain functions of this build, called in the render of the wrapper as the hooks are in the client build.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  return {
    engine,
    cache: engine.cache,
    styled: createStyled(engine, readViewTheme, readNonce, sendStyles),
    // `sheet.card` is a handle that a styled component resolves with the theme of a server component. React
    // serializes the props of a client component, and reads every key of a prop for its messages of
    // development: the key of a handle of this build must not throw there.
    StyleSheet: {
      create: createSheetCreator(engine, useStyle, true) as ServerStyle<T>['StyleSheet']['create'],
    },
    useStyle,
    withStyle: withStyle as ServerStyle<T>['withStyle'],
    useStyleValue: createServerStyleValue(engine.cache),
    // No context in this build: the cache of the engine, as a plain function.
    useCache: () => engine.cache,
    apply: (...entries) => {
      rejectThemedEntries(entries, 'apply()')
      return { className: engine.css(...entries) || undefined }
    },
    css: ((...args: unknown[]) => createCssEntry(engine.cache, args)) as ServerStyle<T>['css'],
    // The provider and `Global` return a Promise only while the nonce a registered source gives is not
    // known yet, which a render of server components awaits: they keep the types of the client build.
    ThemeProvider: createThemeProvider(engine, {
      readFirstSlot,
      readBaseTheme,
      readNonce,
      sendStyles,
    }) as ServerStyle<T>['ThemeProvider'],
    useTheme,
    readTheme: useTheme,
    withTheme: withTheme as ServerStyle<T>['withTheme'],
    themeClass,
    when: engine.when,
    whenScheme: engine.whenScheme,
    keyframes: engine.keyframes as ServerStyle<T>['keyframes'],
    globalStyles: globalStyles as ServerStyle<T>['globalStyles'],
    Global: createGlobal(engine, readViewTheme, readNonce, sendStyles) as ServerStyle<T>['Global'],
  }
}

/** Makes the styling for server components of one theme shape: its own engine, or the one given. */
export function createStyle<T extends object>(
  theme: T,
  options: StyleOptions<T> = {}
): ServerStyle<T> {
  return bindEngine(createStyleEngine(theme, options))
}
