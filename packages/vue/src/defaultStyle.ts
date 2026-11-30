import {
  type BindingOptions,
  createLazyEngine,
  globalStyles,
  keyframes,
  type WebStyleObject,
} from '@umber-style/core'
import {
  createConfiguration,
  createDeferredObject,
  createDeferredRecord,
  createDeferredThemedSheet,
  createLazyStyled,
  pickServerTheme,
  withTagShorthands,
} from '@umber-style/core/internal'
import { defineComponent, h, type Component, type ComputedRef } from 'vue'
import { bindEngine } from './createStyle'
import type { Style, StyledOptions, Theme } from './types'

/** The options of `configure`: the engine options of the core, and the base theme. */
export interface DefaultStyleOptions extends BindingOptions<Theme> {
  /**
   * The base theme, which components read where no provider is above. Vue has no server components, so
   * this is the theme of an app with no provider at all; the name is the one the React binding gives the
   * theme that its server components read, so that one theme module runs on both. When `theme` is given
   * too, `serverTheme` wins, with a warning in development.
   */
  serverTheme?: Theme
  /**
   * The base theme, for an app that has no provider at all.
   * @deprecated The same as `serverTheme`, which is the name the React binding gives it.
   */
  theme?: Theme
}

/** Makes the default styling: one engine, made on first use, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  let bound: Style<Theme> | undefined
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

  const getStyle = (): Style<Theme> => {
    if (!bound) {
      const pending = configuration.read()
      const engine = pending.engine ?? createLazyEngine<Theme>(pending)
      const base = pickServerTheme(pending)
      if (base) engine.setTheme(base)
      bound = bindEngine(engine)
    }
    return bound
  }

  /**
   * Sets the options of the default engine, and gives it a base theme or an engine to share. Call it once,
   * in the module that holds the theme: the same options again do nothing, and other options throw once
   * the default style was used or configured (in development they replace the first ones, with a
   * warning).
   */
  function configure(options: DefaultStyleOptions): void {
    configuration.set(options)
  }

  // `styled(...)(...)` makes a stand-in, so a module can define components before `configure` is called:
  // the real component is made through the engine's own `styled` when it first renders.
  const styled = withTagShorthands(((tag: string | Component, options?: StyledOptions) =>
    (...args: unknown[]) => {
      const component = createLazyStyled(
        () =>
          (getStyle().styled(tag, options) as (...styles: unknown[]) => never)(
            ...args
          ) as unknown as (...all: never[]) => unknown,
        options?.target,
        () => version,
        // Vue gives a functional component its context when it declares two parameters.
        2
      )
      // The attributes are forwarded by the real component, so Vue must not put them on the root.
      Object.assign(component, { inheritAttrs: false })
      return component
    }) as unknown as Style<Theme>['styled'])

  // A sheet is made on first read, so a module can create one before `configure` is called: an object
  // sheet is its entries, made when a key is read; a sheet of a function of the theme is a stand-in whose
  // handles (`sheet.card`) can be read at once and whose entries are made when it is resolved.
  const StyleSheet: Style<Theme>['StyleSheet'] = {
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
              // Vue merges the objects of a list into one: the key of a handle is kept and found by its id.
              isMerged: true,
            })
          )
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as Style<Theme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) => getStyle().useStyle(sheet)) as Style<Theme>['useStyle']

  const useStyleValue: Style<Theme>['useStyleValue'] = (initial, unit) =>
    getStyle().useStyleValue(initial, unit)

  function useTheme(): ComputedRef<Theme> {
    return getStyle().useTheme()
  }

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

  function useThemeClass(): ComputedRef<string | undefined> {
    return getStyle().useThemeClass()
  }

  // A stand-in that renders the real Global, as the provider does.
  const Global = defineComponent({
    name: 'Global',
    inheritAttrs: false,
    setup(_props, { attrs }) {
      const Real = getStyle().Global
      return () => h(Real, attrs as never)
    },
  }) as unknown as Style<Theme>['Global']

  return {
    configure,
    getEngine: () => getStyle().engine,
    styled,
    StyleSheet,
    useStyle,
    useStyleValue,
    useTheme,
    ThemeProvider,
    ThemeScope,
    useThemeClass,
    apply: ((...entries) => getStyle().apply(...entries)) as Style<Theme>['apply'],
    // The entry is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as Style<Theme>['css'],
    when: ((theme, colorScheme) => getStyle().when(theme, colorScheme)) as Style<Theme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as Style<Theme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as Style<Theme>['themeClass'],
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as Style<Theme>['keyframes'],
    globalStyles: globalStyles as Style<Theme>['globalStyles'],
    Global,
  }
}
