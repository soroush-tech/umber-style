import { globalStyles, isDevelopment, keyframes } from '@umber-style/core'
import {
  createConfiguredEngine,
  createDeferredStyle,
  pickServerTheme,
} from '@umber-style/core/internal'
import { bindEngine } from './createStyle'
import { createWrappers } from './createWrappers'
import { createDefaultStyled } from './defaultStyled'
import { claimPrefixStyle, type PrefixStyle, createThemeContexts } from '../theme'
import { watchProvidedCaches } from '../cache'
import type { DefaultStyleOptions, Styled, Theme, ThemeRefs, WebStyle } from '../types'

/** `process` where there is one, as `packages/core/src/dev/devChecks.ts` of the core declares it: not every program of the package has the types of Node. */
declare const process: { env: { NODE_ENV?: string } }

/** Makes the default styling: one engine, made on first use, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  // The contexts exist before the engine, so that the theme context can be exported.
  const contexts = createThemeContexts<Theme>()

  // What providers of the server build share for this prefix: the contexts and, as the holder of the
  // base theme, the options until the engine exists, then the engine.
  const prefixStyle: PrefixStyle = {
    contexts: contexts as never,
    holder: {
      get givenTheme() {
        const pending = readOptions()
        return (
          peekStyle()?.engine.givenTheme ?? pickServerTheme(pending) ?? pending.engine?.givenTheme
        )
      },
      get tokenOptions() {
        const pending = readOptions()
        return peekStyle()?.engine.tokenOptions ?? pending.engine?.tokenOptions ?? pending
      },
    },
  }

  const {
    getStyle,
    peekStyle,
    readOptions,
    readVersion,
    forward,
    css,
    createSheet,
    configure: set,
  } = createDeferredStyle<DefaultStyleOptions, WebStyle<Theme>>((options, isConfigured) => {
    const engine = createConfiguredEngine<Theme>(options)
    // A style that was never configured, under a cache of another key, is the sign of a configure call
    // that did not run in time: said once, in development. What `isDevelopment()` reads is written out
    // in front of it, so that a bundler that writes in production for `process.env.NODE_ENV` leaves
    // the watch and its text out of the bundle.
    if (
      !isConfigured &&
      typeof process === 'object' &&
      process.env != null &&
      process.env.NODE_ENV !== 'production' &&
      isDevelopment()
    ) {
      watchProvidedCaches(engine)
    }
    return bindEngine(engine, options, contexts)
  })

  // The contexts are those of the prefix it will have, for a provider of the server build of that prefix,
  // which may render before the style is first used: the prefix is read from the options until then.
  claimPrefixStyle(() => {
    const pending = readOptions()
    return (
      peekStyle()?.cache.prefix ??
      pending.engine?.cache.prefix ??
      pending.cache?.prefix ??
      pending.prefix ??
      'css'
    )
  }, prefixStyle)

  /**
   * Sets the options of the default engine, and gives it a base theme or an engine to share. Call it once,
   * in the module that holds the theme, before the default style is used: the same options again do
   * nothing; other options replace the first ones with a warning in development, throw in tests, and
   * anywhere else the first call wins.
   */
  function configure(options: DefaultStyleOptions): void {
    set(options)
  }

  // `styled(...)(...)` makes a stand-in, so a module can define components before `configure` is called:
  // the real component is made through the engine's own `styled` when it first renders.
  const styled = createDefaultStyled(() => getStyle().styled, readVersion)

  const useStyle = forward('useStyle')
  const useTheme = forward('useTheme')

  // Over the hooks above, which bind the style in the wrapper's render: wrapping a component leaves
  // `configure` open.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  // A sheet is made on first read, so a module can create one before `configure` is called.
  const StyleSheet: WebStyle<Theme>['StyleSheet'] = { create: createSheet(['resolve'], {}) }

  return {
    configure,
    getEngine: () => getStyle().engine,
    styled: styled as Styled<ThemeRefs<Theme>>,
    StyleSheet,
    useStyle,
    withStyle: withStyle as WebStyle<Theme>['withStyle'],
    useStyleValue: forward('useStyleValue'),
    useCache: forward('useCache'),
    useTheme,
    withTheme: withTheme as WebStyle<Theme>['withTheme'],
    ThemeProvider: forward('ThemeProvider'),
    ThemeScope: forward('ThemeScope'),
    useThemeClass: forward('useThemeClass'),
    ThemeContext: contexts.ThemeContext,
    apply: forward('apply'),
    // The entry is made on first use, so a module can call it before `configure`.
    css,
    when: forward('when'),
    whenScheme: forward('whenScheme'),
    themeClass: forward('themeClass'),
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as WebStyle<Theme>['keyframes'],
    globalStyles: globalStyles as WebStyle<Theme>['globalStyles'],
    Global: forward('Global'),
  }
}
