import {
  type BindingOptions,
  createLazyEngine,
  type Engine,
  globalStyles,
  keyframes,
  type WebStyleObject,
} from '@umber-style/core'
import {
  createDeferredObject,
  createDeferredRecord,
  withTagShorthands,
} from '@umber-style/core/internal'
import { defineComponent, h, type Component, type ComputedRef } from 'vue'
import { bindEngine } from './createStyle'
import type { AppTheme, Style, StyledOptions } from './types'

/** The options of `configure`: the engine options of the core, and the base theme. */
export interface DefaultStyleOptions extends BindingOptions<AppTheme> {
  /** The base theme, for an app that has no provider at all. */
  theme?: AppTheme
}

/** Makes the default styling: one engine, made on first use, behind `styled`, `ThemeProvider` and the rest. */
export function createDefaultStyle() {
  let pending: DefaultStyleOptions = {}
  let bound: Style<AppTheme> | undefined

  const getStyle = (): Style<AppTheme> => {
    if (!bound) {
      const engine = pending.engine ?? createLazyEngine<AppTheme>(pending)
      if (pending.theme) engine.setTheme(pending.theme)
      bound = bindEngine(engine)
    }
    return bound
  }

  /** Sets the options of the default engine, and gives it a base theme or an engine to share. Throws once the default style was used. */
  function configure(options: DefaultStyleOptions): void {
    if (bound) throw new Error('configure must be called before the default style is used.')
    pending = options
  }

  // `styled.div` and the other tags are made on use, through the engine's own `styled`, when the
  // styles are given: reading them (`Object.assign(wrapper, styled)` reads every tag) leaves `configure`
  // open.
  const styled = withTagShorthands(
    ((tag: string | Component, options?: StyledOptions) =>
      (...args: unknown[]) =>
        (getStyle().styled(tag, options) as (...styles: unknown[]) => unknown)(
          ...args
        )) as unknown as Style<AppTheme>['styled']
  )

  // An object sheet is made on first read, so a module can create one before `configure` is called.
  const StyleSheet: Style<AppTheme>['StyleSheet'] = {
    create: ((styles: Record<string, WebStyleObject> | ((theme: AppTheme) => never)) =>
      typeof styles === 'function'
        ? getStyle().StyleSheet.create(styles)
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as Style<AppTheme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) => getStyle().useStyle(sheet)) as Style<AppTheme>['useStyle']

  const useStyleValue: Style<AppTheme>['useStyleValue'] = (initial, unit) =>
    getStyle().useStyleValue(initial, unit)

  function useTheme(): ComputedRef<AppTheme> {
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
  }) as unknown as Style<AppTheme>['ThemeProvider']

  // A stand-in that renders the real ThemeScope, as the provider does.
  const ThemeScope = defineComponent({
    name: 'ThemeScope',
    setup(_props, { slots }) {
      const Real = getStyle().ThemeScope
      return () => h(Real, null, slots)
    },
  }) as unknown as Style<AppTheme>['ThemeScope']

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
  }) as unknown as Style<AppTheme>['Global']

  return {
    configure,
    getEngine: (): Engine<AppTheme> => getStyle().engine,
    styled: styled as Style<AppTheme>['styled'],
    StyleSheet: StyleSheet as Style<AppTheme>['StyleSheet'],
    useStyle: useStyle as Style<AppTheme>['useStyle'],
    useStyleValue: useStyleValue as Style<AppTheme>['useStyleValue'],
    useTheme,
    ThemeProvider,
    ThemeScope,
    useThemeClass,
    apply: ((...entries) => getStyle().apply(...entries)) as Style<AppTheme>['apply'],
    // The entry is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as Style<AppTheme>['css'],
    when: ((theme, colorScheme) => getStyle().when(theme, colorScheme)) as Style<AppTheme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as Style<AppTheme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as Style<AppTheme>['themeClass'],
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as Style<AppTheme>['keyframes'],
    globalStyles: globalStyles as Style<AppTheme>['globalStyles'],
    Global,
  }
}
