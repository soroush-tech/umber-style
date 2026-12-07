import { globalStyles, keyframes } from '@umber-style/core'
import { createConfiguredEngine, createDeferredStyle } from '@umber-style/core/internal'
import { bindEngine } from './createStyle.server'
import { createWrappers } from './createWrappers'
import { createDefaultStyled } from './defaultStyled'
import type { DefaultStyleOptions, ServerStyle, Styled, Theme, ThemeRefs } from '../types'

/** Makes the default styling for server components: one engine, made on first use. */
export function createDefaultStyle() {
  const {
    getStyle,
    readVersion,
    forward,
    css,
    createSheet,
    configure: set,
  } = createDeferredStyle<DefaultStyleOptions, ServerStyle<Theme>>((options) =>
    bindEngine(createConfiguredEngine<Theme>(options))
  )

  /**
   * Sets the options of the default engine, and the theme that server components read. Call it once, in
   * the module that holds the theme, before the default style is used: the same options again do nothing;
   * other options replace the first ones with a warning in development, throw in tests, and anywhere else
   * the first call wins.
   */
  function configure(options: DefaultStyleOptions): void {
    set(options)
  }

  // `styled(...)(...)` makes a stand-in, so a module can define components before `configure` is called:
  // the real component is made through the engine's own `styled` when it first renders.
  const styled = createDefaultStyled(
    () => getStyle().styled as Styled<ThemeRefs<Theme>>,
    readVersion
  )

  const useStyle = forward('useStyle')
  const useTheme = forward('useTheme')

  // Over the hooks above, which bind the style in the wrapper's render: wrapping a component leaves
  // `configure` open.
  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  // A sheet is made on first read, so a module can create one before `configure` is called. The key of a
  // handle of this build holds null, as the bound sheet's does.
  const StyleSheet: ServerStyle<Theme>['StyleSheet'] = {
    create: createSheet(['resolve'], { isMerged: true }),
  }

  return {
    configure,
    getEngine: () => getStyle().engine,
    styled,
    StyleSheet,
    useStyle,
    withStyle: withStyle as ServerStyle<Theme>['withStyle'],
    useStyleValue: forward('useStyleValue'),
    useCache: forward('useCache'),
    useTheme,
    withTheme: withTheme as ServerStyle<Theme>['withTheme'],
    readTheme: useTheme,
    ThemeProvider: forward('ThemeProvider'),
    apply: forward('apply'),
    // The entry is made on first use, so a module can call it before `configure`.
    css,
    when: forward('when'),
    whenScheme: forward('whenScheme'),
    themeClass: forward('themeClass'),
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as ServerStyle<Theme>['keyframes'],
    globalStyles: globalStyles as ServerStyle<Theme>['globalStyles'],
    Global: forward('Global'),
  }
}
