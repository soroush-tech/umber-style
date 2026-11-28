import type { ElementType } from 'react'
import {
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
import { bindEngine } from './createStyle.server'
import { createWrappers } from './createWrappers'
import type {
  AppTheme,
  DefaultStyleOptions,
  GlobalProps,
  ServerStyle,
  Styled,
  StyledOptions,
  WebThemeProviderProps,
} from './types'

/** Makes the default styling for server components: one engine, made on first use. */
export function createDefaultStyle() {
  let pending: DefaultStyleOptions = {}
  let bound: ServerStyle<AppTheme> | undefined

  const getStyle = (): ServerStyle<AppTheme> => {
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
    ((tag: ElementType, options?: StyledOptions) =>
      (...args: unknown[]) =>
        (getStyle().styled(tag, options) as (...styles: unknown[]) => unknown)(
          ...args
        )) as unknown as Styled<AppTheme>
  )

  // An object sheet is made on first read, so a module can create one before `configure` is called.
  const StyleSheet: ServerStyle<AppTheme>['StyleSheet'] = {
    create: ((styles: Record<string, WebStyleObject> | ((theme: AppTheme) => never)) =>
      typeof styles === 'function'
        ? getStyle().StyleSheet.create(styles)
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as ServerStyle<AppTheme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) =>
    getStyle().useStyle(sheet)) as ServerStyle<AppTheme>['useStyle']

  const useStyleValue: ServerStyle<AppTheme>['useStyleValue'] = (initial, unit) =>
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

  return {
    configure,
    getEngine: (): Engine<AppTheme> => getStyle().engine,
    styled: styled as ServerStyle<AppTheme>['styled'],
    StyleSheet: StyleSheet as ServerStyle<AppTheme>['StyleSheet'],
    useStyle: useStyle as ServerStyle<AppTheme>['useStyle'],
    withStyle: withStyle as ServerStyle<AppTheme>['withStyle'],
    useStyleValue: useStyleValue as ServerStyle<AppTheme>['useStyleValue'],
    useTheme,
    withTheme: withTheme as ServerStyle<AppTheme>['withTheme'],
    readTheme: useTheme,
    ThemeProvider,
    apply: ((...entries) => getStyle().apply(...entries)) as ServerStyle<AppTheme>['apply'],
    // The entry is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as ServerStyle<AppTheme>['css'],
    when: ((theme, colorScheme) =>
      getStyle().when(theme, colorScheme)) as ServerStyle<AppTheme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as ServerStyle<AppTheme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as ServerStyle<AppTheme>['themeClass'],
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as ServerStyle<AppTheme>['keyframes'],
    globalStyles: globalStyles as ServerStyle<AppTheme>['globalStyles'],
    Global,
  }
}
