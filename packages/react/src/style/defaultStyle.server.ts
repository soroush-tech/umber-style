import { createLazyEngine, globalStyles, keyframes, type WebStyleObject } from '@umber-style/core'
import {
  createConfiguration,
  createDeferredObject,
  createDeferredRecord,
  createDeferredThemedSheet,
  pickServerTheme,
} from '@umber-style/core/internal'
import { bindEngine } from './createStyle.server'
import { createWrappers } from './createWrappers'
import { createDefaultStyled } from './defaultStyled'
import type {
  DefaultStyleOptions,
  GlobalProps,
  ServerStyle,
  Styled,
  Theme,
  WebThemeProviderProps,
} from '../types'

/** Makes the default styling for server components: one engine, made on first use. */
export function createDefaultStyle() {
  let bound: ServerStyle<Theme> | undefined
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

  const getStyle = (): ServerStyle<Theme> => {
    if (!bound) {
      const pending = configuration.read()
      const engine = pending.engine ?? createLazyEngine<Theme>(pending)
      // The theme that server components read, which have no provider: `serverTheme`, else `theme`.
      const base = pickServerTheme(pending)
      if (base) engine.setTheme(base)
      bound = bindEngine(engine)
    }
    return bound
  }

  /**
   * Sets the options of the default engine, and the theme that server components read. Call it once, in
   * the module that holds the theme, before the default style is used: the same options again do nothing;
   * other options replace the first ones with a warning in development, throw in tests, and anywhere else
   * the first call wins.
   */
  function configure(options: DefaultStyleOptions): void {
    configuration.set(options)
  }

  // `styled(...)(...)` makes a stand-in, so a module can define components before `configure` is called:
  // the real component is made through the engine's own `styled` when it first renders.
  const styled = createDefaultStyled(
    () => getStyle().styled as Styled<Theme>,
    () => version
  )

  // A sheet is made on first read, so a module can create one before `configure` is called: an object
  // sheet is its entries, made when a key is read; a sheet of a function of the theme is a stand-in whose
  // handles (`sheet.card`) can be read at once and whose entries are made when it is resolved.
  const StyleSheet: ServerStyle<Theme>['StyleSheet'] = {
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
              // The key of a handle of this build holds null, as the bound sheet's does.
              isMerged: true,
            })
          )
        : createDeferredRecord(styles, () =>
            getStyle().StyleSheet.create(styles)
          )) as ServerStyle<Theme>['StyleSheet']['create'],
  }

  const useStyle = ((sheet: never) => getStyle().useStyle(sheet)) as ServerStyle<Theme>['useStyle']

  const useStyleValue: ServerStyle<Theme>['useStyleValue'] = (initial, unit) =>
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

  return {
    configure,
    getEngine: () => getStyle().engine,
    styled,
    StyleSheet,
    useStyle,
    withStyle: withStyle as ServerStyle<Theme>['withStyle'],
    useStyleValue,
    useTheme,
    withTheme: withTheme as ServerStyle<Theme>['withTheme'],
    readTheme: useTheme,
    ThemeProvider,
    apply: ((...entries) => getStyle().apply(...entries)) as ServerStyle<Theme>['apply'],
    // The entry is made on first use, so a module can call it before `configure`.
    css: ((...args: unknown[]) =>
      createDeferredObject(() =>
        (getStyle().css as (...all: unknown[]) => object)(...args)
      )) as ServerStyle<Theme>['css'],
    when: ((theme, colorScheme) =>
      getStyle().when(theme, colorScheme)) as ServerStyle<Theme>['when'],
    whenScheme: ((scheme) => getStyle().whenScheme(scheme)) as ServerStyle<Theme>['whenScheme'],
    themeClass: ((theme, colorScheme) =>
      getStyle().themeClass(theme, colorScheme)) as ServerStyle<Theme>['themeClass'],
    // They need no engine, so a module can call them before `configure`.
    keyframes: keyframes as ServerStyle<Theme>['keyframes'],
    globalStyles: globalStyles as ServerStyle<Theme>['globalStyles'],
    Global,
  }
}
