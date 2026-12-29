import { type BindingOptions, type CachePlugin, globalStyles, keyframes } from '@umber-style/core'
import {
  createConfiguredEngine,
  createDeferredStyle,
  createLazyStyled,
  type StyledDefinition,
  withTagShorthands,
} from '@umber-style/core/internal'
import { defineComponent, h, type Component } from 'vue'
import { bindEngine } from './createStyle'
import type { Style, StyledOptions, Theme } from './types'

/** The options of `configure`: the engine options of the core, and the base theme. */
export interface DefaultStyleOptions extends BindingOptions<Theme> {
  /**
   * The theme of anything with no provider above it. The name is the one the React binding gives it, so
   * that one `setup` module runs on both. When `theme` is given too, `serverTheme` wins, with a warning
   * in development.
   */
  serverTheme?: Theme
  /**
   * The base theme, for an app that has no provider at all.
   * @deprecated The same as `serverTheme`, which is its name now.
   */
  theme?: Theme
  /**
   * What each declaration of the default style goes through before it is written, in order (`rtl()` of
   * `@umber-style/rtl`). Set only here; the configuration is shared with the other bindings of the page.
   * Default none: the output is the same as without the option.
   */
  plugins?: readonly CachePlugin[]
}

/** Makes the default styling: one engine, made on first use, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  const {
    getStyle,
    readVersion,
    createSheet,
    css,
    forward,
    configure: set,
  } = createDeferredStyle<DefaultStyleOptions, Style<Theme>>((options) =>
    bindEngine(createConfiguredEngine<Theme>(options))
  )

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
  const styled = withTagShorthands(((tag: string | Component, options?: StyledOptions) =>
    (...args: unknown[]) => {
      const definition: StyledDefinition = { tag, options, args }
      const component = createLazyStyled(
        // The options are read from the definition when the component is made: a tool may have replaced them.
        () =>
          (
            getStyle().styled(tag, definition.options as StyledOptions | undefined) as (
              ...styles: unknown[]
            ) => never
          )(...args) as unknown as (...all: never[]) => unknown,
        definition,
        readVersion,
        // Vue gives a functional component its context when it declares two parameters.
        2
      )
      // The attributes are forwarded by the real component, so Vue must not put them on the root.
      Object.assign(component, { inheritAttrs: false })
      return component
    }) as unknown as Style<Theme>['styled'])

  // A stand-in that renders the real provider, which exists only once the engine does.
  const ThemeProvider = defineComponent({
    name: 'ThemeProvider',
    inheritAttrs: false,
    setup(_props, { attrs, slots }) {
      const Provider = getStyle().ThemeProvider
      return () => h(Provider, attrs as never, slots)
    },
  }) as unknown as Style<Theme>['ThemeProvider']

  // A stand-in that renders the real ThemeScope, as the provider does.
  const ThemeScope = defineComponent({
    name: 'ThemeScope',
    setup(_props, { slots }) {
      const Real = getStyle().ThemeScope
      return () => h(Real, null, slots)
    },
  }) as unknown as Style<Theme>['ThemeScope']

  // A stand-in that renders the real Global, as the provider does.
  const Global = defineComponent({
    name: 'Global',
    inheritAttrs: false,
    setup(_props, { attrs }) {
      const Real = getStyle().Global
      return () => h(Real, attrs as never)
    },
  }) as unknown as Style<Theme>['Global']

  // A sheet is made on first read, so a module can create one before `configure` is called. Vue merges the
  // objects of a list into one: the key of a handle is kept and found by its id.
  const StyleSheet: Style<Theme>['StyleSheet'] = {
    create: createSheet(['resolve'], { isMerged: true }),
  }

  return {
    configure,
    getEngine: () => getStyle().engine,
    styled,
    StyleSheet,
    useStyle: forward('useStyle'),
    useStyleValue: forward('useStyleValue'),
    useCache: forward('useCache'),
    useTheme: forward('useTheme'),
    ThemeProvider,
    ThemeScope,
    useThemeClass: forward('useThemeClass'),
    apply: forward('apply'),
    // The entry is made on first use, so a module can call it before `configure`.
    css,
    when: forward('when'),
    whenScheme: forward('whenScheme'),
    themeClass: forward('themeClass'),
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as Style<Theme>['keyframes'],
    globalStyles: globalStyles as Style<Theme>['globalStyles'],
    Global,
  }
}
