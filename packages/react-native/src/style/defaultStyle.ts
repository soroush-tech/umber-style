import { createContext, type ElementType } from 'react'
import { globalStyles, keyframes, type Theme } from '@umber-style/core'
import {
  createDeferredStyle,
  createLazyFunction,
  pickServerTheme,
} from '@umber-style/core/internal'
import { bindHolder } from './createStyle'
import { createWrappers } from './createWrappers'
import type { ThemeHolder } from '../theme'
import {
  type NativeStyleInput,
  type NativeTheme,
  platformStyleSheet,
  DEFAULT_REM_BASE,
  warnAboutLateRemBase,
} from '../native'
import { assertNativeTag, flattenStyled, registerLayoutDriver, registerStyled } from '../styled'
import type { NativePlugin, NativeStyle, Styled, StyledOptions, StyleOptions } from '../types'
import { useMediaMatch, warnAboutDeprecatedOptions, type MediaQueryOptions } from '../window'

/** The options of `configure()`: those of `createStyle` for the default style, and its base theme. */
export interface DefaultStyleOptions extends StyleOptions<Theme> {
  /**
   * The theme of anything with no provider above it. The name is the one the web binding gives it, so that
   * one `setup` module runs on both. When `theme` is given too, `serverTheme` wins, with a warning in
   * development.
   */
  serverTheme?: Theme
  /**
   * The base theme, for an app that has no provider at all.
   * @deprecated The same as `serverTheme`, which is its name now.
   */
  theme?: Theme
  /**
   * The native plugins of the style (`rtl()` of `@umber-style/rtl`): each styled component and
   * `useStyle` runs them over the styles it resolves. Only `configure` takes them; `createStyle` ignores them.
   */
  plugins?: readonly NativePlugin[]
}

/** Makes the default styling: one holder of the base theme, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  const holder: ThemeHolder<Theme> = { baseTheme: undefined }
  // The context exists before the style is used, so that it can be exported.
  const ThemeContext = createContext<NativeTheme<Theme> | undefined>(undefined)
  const {
    getStyle,
    readOptions,
    readVersion,
    forward,
    css,
    createSheet,
    configure: set,
  } = createDeferredStyle<DefaultStyleOptions, NativeStyle<Theme>>((settings) => {
    holder.baseTheme = pickServerTheme(settings)
    return bindHolder(holder, ThemeContext, settings, settings.plugins)
  })

  /**
   * Gives the default style a base theme and its options (`remBase`, `lengthKeys`, `animated`). Call it
   * once, in the module that holds the theme, before the default style is used: the same options again do
   * nothing; other options replace the first ones with a warning in development, throw in tests, and
   * anywhere else the first call wins.
   */
  function configure(options: DefaultStyleOptions): void {
    warnAboutLateRemBase(options.remBase ?? DEFAULT_REM_BASE)
    warnAboutDeprecatedOptions(options)
    set(options)
    // Now and not when the style is made: a component can call `useLayoutTransition` before that.
    registerLayoutDriver(options.animated)
  }

  // `styled(tag)(...)` makes a stand-in, so a module can define components before `configure` is called:
  // the real component is made through the style's own `styled` when it first renders.
  // Over another stand-in (or a styled component) it is flattened as `createStyled` does, from the parts the
  // stand-in is registered with: the real component is made over the base, with the merged options.
  const styled = ((tag: ElementType, options: StyledOptions = {}) => {
    assertNativeTag(tag)
    const { base, styles: innerStyles, options: flat } = flattenStyled(tag, options)
    return (...given: unknown[]) => {
      const styles = [...innerStyles, ...given]
      const { standIn } = createLazyFunction(
        () =>
          (getStyle().styled(base, flat) as (...all: unknown[]) => (props: object) => unknown)(
            ...styles
          ),
        readVersion
      )
      return registerStyled(standIn, { base, styles: styles as NativeStyleInput[], options: flat })
    }
  }) as unknown as Styled<NativeTheme<Theme>>

  const useStyle = forward('useStyle')
  const useTheme = forward('useTheme')

  // Over the hooks above, which bind the style in the wrapper's render: wrapping a component leaves
  // `configure` open.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  /** Whether the media query `query` matches the window; a `rem` or `em` length in it is the `remBase` of `configure`. */
  function useMediaQuery(query: string, options: MediaQueryOptions = {}): boolean {
    return useMediaMatch(query, options, readOptions().remBase ?? DEFAULT_REM_BASE)
  }

  // A sheet is registered on first read, so a module can create one before `configure` is called.
  const StyleSheet: NativeStyle<Theme>['StyleSheet'] = {
    ...platformStyleSheet,
    create: createSheet(['prepare', 'resolve']),
  }

  return {
    configure,
    styled,
    StyleSheet,
    useStyle,
    useStyleValue: forward('useStyleValue'),
    withStyle: withStyle as NativeStyle<Theme>['withStyle'],
    useTheme,
    withTheme: withTheme as NativeStyle<Theme>['withTheme'],
    ThemeProvider: forward('ThemeProvider'),
    ThemeScope: forward('ThemeScope'),
    useThemeClass: forward('useThemeClass'),
    useMediaQuery,
    ThemeContext,
    apply: forward('apply'),
    // The style is made on first use, so a module can call it before `configure`.
    css,
    when: forward('when'),
    whenScheme: forward('whenScheme'),
    themeClass: forward('themeClass'),
    keyframes: keyframes as NativeStyle<Theme>['keyframes'],
    globalStyles: globalStyles as NativeStyle<Theme>['globalStyles'],
    Global: forward('Global'),
  }
}
