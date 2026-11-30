import {
  createLazyEngine,
  globalStyles,
  isDevelopment,
  keyframes,
  type WebStyleObject,
} from '@umber-style/core'
import {
  createConfiguration,
  createDeferredObject,
  createDeferredRecord,
  createDeferredThemedSheet,
} from '@umber-style/core/internal'
import { bindEngine } from './createStyle'
import { createWrappers } from './createWrappers'
import { createDefaultStyled } from './defaultStyled'
import { claimPrefixStyle, type PrefixStyle } from './ProviderScope'
import { createThemeContexts } from './ThemeValue'
import { watchProvidedCaches } from './watchProvidedCaches'
import type {
  DefaultStyleOptions,
  GlobalProps,
  Styled,
  Theme,
  ThemeScopeProps,
  WebStyle,
  WebThemeProviderProps,
} from './types'

/** `process` where there is one, as `devChecks.ts` of the core declares it: not every program of the package has the types of Node. */
declare const process: { env: { NODE_ENV?: string } }

/** Makes the default styling: one engine, made on first use, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  let bound: WebStyle<Theme> | undefined
  // Counts the times the default style was bound again after other options replaced the first ones
  // (development): the components that stand in for a styled component are made again for the new one.
  let version = 0
  const configuration = createConfiguration<DefaultStyleOptions>({
    isBound: () => bound !== undefined,
    replace: () => {
      bound = undefined
      version++
    },
  })
  // The contexts exist before the engine, so that the theme context can be exported.
  const contexts = createThemeContexts<Theme>()

  // What providers of the server build share for this prefix: the contexts, the marked paths they sent,
  // and, as the holder of the base theme, the options until the engine exists, then the engine.
  const prefixStyle: PrefixStyle = {
    contexts: contexts as never,
    marks: {},
    holder: {
      get givenTheme() {
        const pending = configuration.read()
        return bound?.engine.givenTheme ?? pending.theme ?? pending.engine?.givenTheme
      },
      get tokenOptions() {
        const pending = configuration.read()
        return bound?.engine.tokenOptions ?? pending.engine?.tokenOptions ?? pending
      },
      readMarks: () => bound?.engine.readMarks() ?? prefixStyle.marks,
      learnMarks: (marks) => bound?.engine.learnMarks(marks),
    },
  }

  const getStyle = (): WebStyle<Theme> => {
    if (!bound) {
      const pending = configuration.read()
      const engine = pending.engine ?? createLazyEngine<Theme>(pending)
      // A style that was never configured, under a cache of another key, is the sign of a configure call
      // that did not run in time: said once, in development. What `isDevelopment()` reads is written out
      // in front of it, so that a bundler that writes in production for `process.env.NODE_ENV` leaves
      // the watch and its text out of the bundle.
      if (
        !configuration.isConfigured &&
        typeof process === 'object' &&
        process.env != null &&
        process.env.NODE_ENV !== 'production' &&
        isDevelopment()
      ) {
        watchProvidedCaches(engine)
      }
      // The client build reads the base theme that `theme` gives: `serverTheme` is for server components.
      if (pending.theme) engine.setTheme(pending.theme)
      // The marked paths that providers of the server build sent before this style was bound.
      engine.learnMarks(prefixStyle.marks)
      bound = bindEngine(engine, pending, contexts)
    }
    return bound
  }

  // The contexts are those of the prefix it will have, for a provider of the server build of that prefix,
  // which may render before the style is first used: the prefix is read from the options until then.
  claimPrefixStyle(() => {
    const pending = configuration.read()
    return (
      bound?.cache.prefix ??
      pending.engine?.cache.prefix ??
      pending.cache?.prefix ??
      pending.prefix ??
      'css'
    )
  }, prefixStyle)

  /**
   * Sets the options of the default engine, and gives it a base theme or an engine to share. Call it once,
   * in the module that holds the theme: the same options again do nothing, and other options throw once
   * the default style was used or configured (in development they replace the first ones, with a warning).
   */
  function configure(options: DefaultStyleOptions): void {
    configuration.set(options)
  }

  // `styled(...)(...)` makes a stand-in, so a module can define components before `configure` is called:
  // the real component is made through the engine's own `styled` when it first renders.
  const styled = createDefaultStyled(
    () => getStyle().styled,
    () => version
  )

  // A sheet is made on first read, so a module can create one before `configure` is called: an object
  // sheet is its entries, made when a key is read; a sheet of a function of the theme is a stand-in whose
  // handles (`sheet.card`) can be read at once and whose entries are made when it is resolved.
  const StyleSheet: WebStyle<Theme>['StyleSheet'] = {
    create: ((styles: Record<string, WebStyleObject> | ((theme: Theme) => never)) =>
      typeof styles === 'function'
        ? createDeferredThemedSheet(
            () =>
              getStyle().StyleSheet.create(styles) as unknown as {
                resolve(theme?: unknown): object
              },
            ['resolve'],
            (standIn) => ({
              readEntry: (key) =>
                (getStyle().useStyle(standIn as never) as Record<string, unknown>)[key],
            })
          )
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as WebStyle<Theme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) => getStyle().useStyle(sheet)) as WebStyle<Theme>['useStyle']

  const useStyleValue: WebStyle<Theme>['useStyleValue'] = (initial, unit) =>
    getStyle().useStyleValue(initial, unit)

  function useTheme(): Theme {
    return getStyle().useTheme()
  }

  // Over the hooks above, which bind the style in the wrapper's render: wrapping a component leaves
  // `configure` open.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  function ThemeProvider(props: WebThemeProviderProps<Theme>) {
    return getStyle().ThemeProvider(props)
  }

  function Global(props: GlobalProps<Theme>) {
    return getStyle().Global(props)
  }

  function ThemeScope(props: ThemeScopeProps) {
    return getStyle().ThemeScope(props)
  }

  function useThemeClass(): string | undefined {
    return getStyle().useThemeClass()
  }

  return {
    configure,
    getEngine: () => getStyle().engine,
    styled: styled as Styled<Theme>,
    StyleSheet,
    useStyle,
    withStyle: withStyle as WebStyle<Theme>['withStyle'],
    useStyleValue,
    useTheme,
    withTheme: withTheme as WebStyle<Theme>['withTheme'],
    ThemeProvider,
    ThemeScope,
    useThemeClass,
    ThemeContext: contexts.ThemeContext,
    apply: ((...entries) => getStyle().apply(...entries)) as WebStyle<Theme>['apply'],
    // The entry is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as WebStyle<Theme>['css'],
    when: ((theme, colorScheme) => getStyle().when(theme, colorScheme)) as WebStyle<Theme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as WebStyle<Theme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as WebStyle<Theme>['themeClass'],
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as WebStyle<Theme>['keyframes'],
    globalStyles: globalStyles as WebStyle<Theme>['globalStyles'],
    Global,
  }
}
