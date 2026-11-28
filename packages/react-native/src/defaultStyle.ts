import { createContext } from 'react'
import { globalStyles, keyframes } from '@umber-style/core'
import { createDeferredObject, createDeferredRecord } from '@umber-style/core/internal'
import type { NativeStyleObject } from './nativeStyle'
import { bindHolder } from './createStyle'
import { createWrappers } from './createWrappers'
import type { ThemeHolder } from './ThemeValue'
import type { NativeTheme } from './nativeTheme'
import { platformStyleSheet } from './platform'
import type {
  AppTheme,
  GlobalProps,
  NativeStyle,
  Styled,
  StyleOptions,
  ThemeProviderProps,
  ThemeScopeProps,
} from './types'
import { DEFAULT_REM_BASE } from './units'
import { useMediaMatch, type MediaQueryOptions } from './windowState'

/** The options of `configure()`: those of `createStyle` for the default style, and its base theme. */
export interface DefaultStyleOptions extends StyleOptions<AppTheme> {
  /** The base theme, for an app that has no provider at all. */
  theme?: AppTheme
}

/** Makes the default styling: one holder of the base theme, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  const holder: ThemeHolder<AppTheme> = { baseTheme: undefined }
  let bound: NativeStyle<AppTheme> | undefined
  let settings: DefaultStyleOptions = {}
  // The context exists before the style is used, so that it can be exported.
  const ThemeContext = createContext<NativeTheme<AppTheme> | undefined>(undefined)

  const getStyle = (): NativeStyle<AppTheme> => {
    bound ??= bindHolder(holder, ThemeContext, settings)
    return bound
  }

  /** Gives the default style a base theme and its options (`remBase`, `lengthKeys`, `animated`). Throws once the default style was used. */
  function configure(options: DefaultStyleOptions): void {
    if (bound) throw new Error('configure must be called before the default style is used.')
    holder.baseTheme = options.theme
    settings = options
  }

  const styled = ((tag, options) => getStyle().styled(tag, options)) as Styled<
    NativeTheme<AppTheme>
  >

  // An object sheet is registered on first read, so a module can create one before `configure` is called.
  const StyleSheet: NativeStyle<AppTheme>['StyleSheet'] = {
    ...platformStyleSheet,
    create: ((
      styles: Record<string, NativeStyleObject> | ((theme: NativeTheme<AppTheme>) => never)
    ) =>
      typeof styles === 'function'
        ? getStyle().StyleSheet.create(styles)
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as NativeStyle<AppTheme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) =>
    getStyle().useStyle(sheet)) as NativeStyle<AppTheme>['useStyle']

  function useTheme(): NativeTheme<AppTheme> {
    return getStyle().useTheme()
  }

  // Over the hooks above, which bind the style in the wrapper's render: wrapping a component leaves
  // `configure` open.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  function ThemeProvider(props: ThemeProviderProps<AppTheme>) {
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

  /** Whether the media query `query` matches the window; a `rem` or `em` length in it is the `remBase` of `configure`. */
  function useMediaQuery(query: string, options: MediaQueryOptions = {}): boolean {
    return useMediaMatch(query, options, settings.remBase ?? DEFAULT_REM_BASE)
  }

  return {
    configure,
    styled: styled as NativeStyle<AppTheme>['styled'],
    StyleSheet: StyleSheet as NativeStyle<AppTheme>['StyleSheet'],
    useStyle: useStyle as NativeStyle<AppTheme>['useStyle'],
    withStyle: withStyle as NativeStyle<AppTheme>['withStyle'],
    useTheme,
    withTheme: withTheme as NativeStyle<AppTheme>['withTheme'],
    ThemeProvider,
    ThemeScope,
    useThemeClass,
    useMediaQuery,
    ThemeContext: ThemeContext as NativeStyle<AppTheme>['ThemeContext'],
    apply: ((...entries) => getStyle().apply(...entries)) as NativeStyle<AppTheme>['apply'],
    // The style is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as NativeStyle<AppTheme>['css'],
    when: ((theme, colorScheme) =>
      getStyle().when(theme, colorScheme)) as NativeStyle<AppTheme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as NativeStyle<AppTheme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as NativeStyle<AppTheme>['themeClass'],
    keyframes: keyframes as NativeStyle<AppTheme>['keyframes'],
    globalStyles: globalStyles as NativeStyle<AppTheme>['globalStyles'],
    Global,
  }
}
