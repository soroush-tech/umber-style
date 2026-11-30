import { createContext, type ElementType } from 'react'
import { globalStyles, keyframes, type Theme } from '@umber-style/core'
import {
  createConfiguration,
  createDeferredObject,
  createDeferredRecord,
  createDeferredThemedSheet,
  createLazyFunction,
  pickServerTheme,
} from '@umber-style/core/internal'
import type { NativeStyleObject } from './nativeStyle'
import { bindHolder } from './createStyle'
import { createWrappers } from './createWrappers'
import type { ThemeHolder } from './ThemeValue'
import type { NativeTheme } from './nativeTheme'
import { platformStyleSheet } from './platform'
import { assertNativeTag } from './styled'
import type {
  GlobalProps,
  NativeStyle,
  Styled,
  StyledOptions,
  StyleOptions,
  ThemeProviderProps,
  ThemeScopeProps,
} from './types'
import { DEFAULT_REM_BASE } from './units'
import { useMediaMatch, type MediaQueryOptions } from './windowState'

/** The options of `configure()`: those of `createStyle` for the default style, and its base theme. */
export interface DefaultStyleOptions extends StyleOptions<Theme> {
  /**
   * The base theme, which components read where no provider is above. React Native has no server
   * components, so this is the theme of an app with no provider at all; the name is the one the web
   * binding gives the theme that its server components read, so that one theme module runs on both. When
   * `theme` is given too, `serverTheme` wins, with a warning in development.
   */
  serverTheme?: Theme
  /**
   * The base theme, for an app that has no provider at all.
   * @deprecated The same as `serverTheme`, which is the name the web binding gives it.
   */
  theme?: Theme
}

/** Makes the default styling: one holder of the base theme, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  const holder: ThemeHolder<Theme> = { baseTheme: undefined }
  let bound: NativeStyle<Theme> | undefined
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
  // The context exists before the style is used, so that it can be exported.
  const ThemeContext = createContext<NativeTheme<Theme> | undefined>(undefined)

  const getStyle = (): NativeStyle<Theme> => {
    if (bound === undefined) {
      const settings = configuration.read()
      holder.baseTheme = pickServerTheme(settings)
      bound = bindHolder(holder, ThemeContext, settings)
    }
    return bound
  }

  /**
   * Gives the default style a base theme and its options (`remBase`, `lengthKeys`, `animated`). Call it
   * once, in the module that holds the theme: the same options again do nothing, and other options throw
   * once the default style was used or configured (in development they replace the first ones, with a
   * warning).
   */
  function configure(options: DefaultStyleOptions): void {
    configuration.set(options)
  }

  // `styled(tag)(...)` makes a stand-in, so a module can define components before `configure` is called:
  // the real component is made through the style's own `styled` when it first renders.
  const styled = ((tag: ElementType, options?: StyledOptions) => {
    assertNativeTag(tag)
    return (...styles: unknown[]) =>
      createLazyFunction(
        () =>
          (getStyle().styled(tag, options) as (...all: unknown[]) => (props: object) => unknown)(
            ...styles
          ),
        () => version
      ).standIn
  }) as unknown as Styled<NativeTheme<Theme>>

  // A sheet is registered on first read, so a module can create one before `configure` is called: an
  // object sheet is its entries, registered when a key is read; a sheet of a function of the theme is a
  // stand-in whose handles (`sheet.card`) can be read at once and whose entries are made when it is resolved.
  const StyleSheet: NativeStyle<Theme>['StyleSheet'] = {
    ...platformStyleSheet,
    create: ((styles: Record<string, NativeStyleObject> | ((theme: NativeTheme<Theme>) => never)) =>
      typeof styles === 'function'
        ? createDeferredThemedSheet(
            () =>
              getStyle().StyleSheet.create(styles) as unknown as {
                prepare(theme: unknown): object
                resolve(theme: unknown, condition?: unknown): object
              },
            ['prepare', 'resolve'],
            () => ({})
          )
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as NativeStyle<Theme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) => getStyle().useStyle(sheet)) as NativeStyle<Theme>['useStyle']

  function useTheme(): NativeTheme<Theme> {
    return getStyle().useTheme()
  }

  // Over the hooks above, which bind the style in the wrapper's render: wrapping a component leaves
  // `configure` open.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  function ThemeProvider(props: ThemeProviderProps<Theme>) {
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

  /** Whether the media query `query` matches the window; a `rem` or `em` length in it is the `remBase` of `configure`. */
  function useMediaQuery(query: string, options: MediaQueryOptions = {}): boolean {
    return useMediaMatch(query, options, configuration.read().remBase ?? DEFAULT_REM_BASE)
  }

  return {
    configure,
    styled,
    StyleSheet,
    useStyle,
    withStyle: withStyle as NativeStyle<Theme>['withStyle'],
    useTheme,
    withTheme: withTheme as NativeStyle<Theme>['withTheme'],
    ThemeProvider,
    ThemeScope,
    useThemeClass,
    useMediaQuery,
    ThemeContext,
    apply: ((...entries) => getStyle().apply(...entries)) as NativeStyle<Theme>['apply'],
    // The style is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as NativeStyle<Theme>['css'],
    when: ((theme, colorScheme) =>
      getStyle().when(theme, colorScheme)) as NativeStyle<Theme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as NativeStyle<Theme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as NativeStyle<Theme>['themeClass'],
    keyframes: keyframes as NativeStyle<Theme>['keyframes'],
    globalStyles: globalStyles as NativeStyle<Theme>['globalStyles'],
    Global,
  }
}
