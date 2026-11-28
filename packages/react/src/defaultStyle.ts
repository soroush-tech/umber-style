import type { ElementType } from 'react'
import {
  createLazyEngine,
  type Engine,
  globalStyles,
  isDevelopment,
  keyframes,
  type WebStyleObject,
} from '@umber-style/core'
import {
  createDeferredObject,
  createDeferredRecord,
  withTagShorthands,
} from '@umber-style/core/internal'
import { bindEngine } from './createStyle'
import { createWrappers } from './createWrappers'
import { claimPrefixStyle } from './ProviderScope'
import { createThemeContexts } from './ThemeValue'
import { watchProvidedCaches } from './watchProvidedCaches'
import type {
  AppTheme,
  DefaultStyleOptions,
  GlobalProps,
  Styled,
  StyledOptions,
  ThemeScopeProps,
  WebStyle,
  WebThemeProviderProps,
} from './types'

/** `process` where there is one, as `devChecks.ts` of the core declares it: not every program of the package has the types of Node. */
declare const process: { env: { NODE_ENV?: string } }

/** Makes the default styling: one engine, made on first use, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  let pending: DefaultStyleOptions = {}
  let isConfigured = false
  let bound: WebStyle<AppTheme> | undefined
  // The contexts exist before the engine, so that the theme context can be exported.
  const contexts = createThemeContexts<AppTheme>()

  const getStyle = (): WebStyle<AppTheme> => {
    if (!bound) {
      const engine = pending.engine ?? createLazyEngine<AppTheme>(pending)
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
      if (pending.theme) engine.setTheme(pending.theme)
      bound = bindEngine(engine, pending, contexts)
    }
    return bound
  }

  // The contexts are those of the prefix it will have, for a provider of the server build of that prefix,
  // which may render before the style is first used: the prefix and the base theme are read from the
  // options until then.
  claimPrefixStyle(
    () =>
      bound?.cache.prefix ??
      pending.engine?.cache.prefix ??
      pending.cache?.prefix ??
      pending.prefix ??
      'css',
    {
      contexts: contexts as never,
      holder: {
        get givenTheme() {
          return bound?.engine.givenTheme ?? pending.theme ?? pending.engine?.givenTheme
        },
        get tokenOptions() {
          return bound?.engine.tokenOptions ?? pending.engine?.tokenOptions ?? pending
        },
      },
    }
  )

  /** Sets the options of the default engine, and gives it a base theme or an engine to share. Throws once the default style was used. */
  function configure(options: DefaultStyleOptions): void {
    if (bound) throw new Error('configure must be called before the default style is used.')
    pending = options
    isConfigured = true
  }

  // `styled.div` and the other tags are made on use, through the engine's own `styled`, when the
  // styles are given: reading them (`Object.assign(wrapper, styled)` reads every tag) leaves `configure`
  // open.
  const styled = withTagShorthands(
    ((tag: ElementType, options?: StyledOptions) =>
      (...args: unknown[]) =>
        (getStyle().styled(tag, options) as (...styles: unknown[]) => unknown)(
          ...args
        )) as unknown as Styled<AppTheme>
  )

  // An object sheet is made on first read, so a module can create one before `configure` is called.
  const StyleSheet: WebStyle<AppTheme>['StyleSheet'] = {
    create: ((styles: Record<string, WebStyleObject> | ((theme: AppTheme) => never)) =>
      typeof styles === 'function'
        ? getStyle().StyleSheet.create(styles)
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as WebStyle<AppTheme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) => getStyle().useStyle(sheet)) as WebStyle<AppTheme>['useStyle']

  const useStyleValue: WebStyle<AppTheme>['useStyleValue'] = (initial, unit) =>
    getStyle().useStyleValue(initial, unit)

  function useTheme(): AppTheme {
    return getStyle().useTheme()
  }

  // Over the hooks above, which bind the style in the wrapper's render: wrapping a component leaves
  // `configure` open.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  function ThemeProvider(props: WebThemeProviderProps<AppTheme>) {
    return getStyle().ThemeProvider(props)
  }

  function Global(props: GlobalProps<AppTheme>) {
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
    getEngine: (): Engine<AppTheme> => getStyle().engine,
    styled: styled as WebStyle<AppTheme>['styled'],
    StyleSheet: StyleSheet as WebStyle<AppTheme>['StyleSheet'],
    useStyle: useStyle as WebStyle<AppTheme>['useStyle'],
    withStyle: withStyle as WebStyle<AppTheme>['withStyle'],
    useStyleValue: useStyleValue as WebStyle<AppTheme>['useStyleValue'],
    useTheme,
    withTheme: withTheme as WebStyle<AppTheme>['withTheme'],
    ThemeProvider,
    ThemeScope,
    useThemeClass,
    ThemeContext: contexts.ThemeContext as WebStyle<AppTheme>['ThemeContext'],
    apply: ((...entries) => getStyle().apply(...entries)) as WebStyle<AppTheme>['apply'],
    // The entry is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as WebStyle<AppTheme>['css'],
    when: ((theme, colorScheme) =>
      getStyle().when(theme, colorScheme)) as WebStyle<AppTheme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as WebStyle<AppTheme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as WebStyle<AppTheme>['themeClass'],
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as WebStyle<AppTheme>['keyframes'],
    globalStyles: globalStyles as WebStyle<AppTheme>['globalStyles'],
    Global,
  }
}
