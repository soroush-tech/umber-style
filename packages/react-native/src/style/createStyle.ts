import { createElement, Fragment, type Context, type ReactElement } from 'react'
import { createNativeThemeKey, type InteractionState, type NativeCondition } from '../state'
import { globalStyles, isThemedSheet, keyframes, type ThemedEntries } from '@umber-style/core'
import {
  createLazyRecord,
  createSchemeKey,
  createThemedSheet,
  readThemeOrEmpty,
  readStaticTemplate,
  rejectFunctions,
  rejectThemedEntries,
} from '@umber-style/core/internal'
import { createWrappers } from './createWrappers'
import {
  guardTheme,
  readMediaKey,
  readWindowState,
  useMediaKey,
  type WindowState,
  warnAboutDeprecatedOptions,
  warnAboutSheetEm,
  warnAboutIgnoredOptions,
} from '../window'
import { createThemeValue, type ThemeHolder, type ThemeValueProviderProps } from '../theme'
import type {
  GlobalProps,
  NativeDirection,
  NativeStyle,
  NativePlugin,
  SheetDefinition,
  StyleOptions,
  ThemeProviderProps,
  ThemeSetProviderProps,
  ThemeScopeProps,
} from '../types'
import {
  isEmStyle,
  mapEms,
  type NativeObjectSheet,
  type NativeSheetEntry,
  type NativeSheetStyles,
  type NativeStyleObject,
  assignInOrder,
  dropCovered,
  DEFAULT_LENGTH_KEYS,
  toNativeTheme,
  type NativeTheme,
  platformStyleSheet,
  DEFAULT_REM_BASE,
} from '../native'
import {
  createStyled,
  createEntryParts,
  createUseStyleValue,
  keepEntryParts,
  setEntryParts,
  type EntryParts,
  registerLayoutDriver,
  registerStyles,
  collectKeys,
  NO_KEYS,
  toNativeStyle,
  type NativeSettings,
  type StyleKeys,
} from '../styled'
import {
  applyPluginsToEntries,
  readNativePlugins,
  rememberHandled,
  useDirection,
  useHandledDirection,
} from '../styled/nativePlugins'

export type { StyleOptions } from '../types'

/** A sheet made from a function on React Native: its styles are registered with the platform once for each theme. */
interface NativeSheet<S extends NativeSheetStyles, T> extends SheetDefinition<S, NativeSheetEntry> {
  /** The sheet of `theme`, registered once for each theme object. */
  prepare(theme: T): RegisteredSheet<S>
  /** The entries for `theme`, the providers of `condition` and the window now. */
  resolve(theme: T, condition?: NativeCondition): { [K in keyof S]: NativeStyleObject }
}

/** The entries of a sheet as registered with the platform, and its sources, for the entries that depend on a condition or the window. */
interface RegisteredSheet<S extends NativeSheetStyles> {
  entries: { [K in keyof S]: NativeStyleObject }
  source: S
  /** What each entry that has a key to resolve keeps for the `style` of a styled component. */
  parts: Record<string, EntryParts>
  /** The condition and media keys of each entry. */
  keys: Record<string, StyleKeys>
  /** Whether an entry has a condition key, so that the entries depend on the providers. */
  isConditional: boolean
  /** The media queries of the entries, each once. */
  queries: readonly string[]
  /** Whether an entry has a `whenScheme()` key. */
  hasScheme: boolean
  /** The entries for each set of matching queries, with the ones that depend on the window only registered for it. */
  byWindow?: Map<string, { [K in keyof S]: NativeStyleObject }>
}

const NO_QUERIES: readonly string[] = []

/** The name of the sheet entry `key` in the development warnings. */
const toEntryName = (key: string) => `sheet entry "${key}"`

/** What turning a sheet entry into a native style needs: the base of `rem` and the motion of the styling. */
type SheetSettings = Omit<NativeSettings, 'name'>

/** The settings of the sheet entry `key`: `base` with the name the development warnings give it. */
const toEntrySettings = (base: SheetSettings, key: string): NativeSettings => ({
  ...base,
  name: toEntryName(key),
})

/**
 * `style` as a sheet has it: a native style, without its lengths in `em`, which need the font size of an
 * element and a sheet is made before any. Each one left out is reported in development.
 */
function toSheetStyle(
  style: Record<string, unknown>,
  settings: NativeSettings,
  condition?: NativeCondition,
  state?: WindowState,
  interaction?: InteractionState
): NativeStyleObject {
  const made = toNativeStyle(style, condition, settings, state, interaction)
  if (!isEmStyle(made)) return made
  return mapEms(made, (key, _em, value) => {
    warnAboutSheetEm(key, value, settings.name)
    return undefined
  }) as NativeStyleObject
}

/** Gives each object of `entries` the parts of its name, so that it can be resolved again. */
function linkEntries(
  entries: Record<string, NativeStyleObject>,
  parts: Record<string, EntryParts>
): void {
  for (const [name, found] of Object.entries(parts)) setEntryParts(entries[name], found)
}

/** Registers `source` with the platform StyleSheet, without the keys that only the web has; a `rem` length is `remBase` times its number. */
function register<S extends NativeSheetStyles>(source: S, base: SheetSettings): RegisteredSheet<S> {
  const pairs = Object.entries(source).map(([key, style]) => [
    key,
    toSheetStyle(style, toEntrySettings(base, key)),
  ])
  const entries = registerStyles(pairs as [string, NativeStyleObject][]) as {
    [K in keyof S]: NativeStyleObject
  }
  // The keys of all the entries together, then of each one when there are any.
  let all: StyleKeys | undefined
  for (const key in source) all = collectKeys(source[key], all)
  const keys: Record<string, StyleKeys> = {}
  const parts: Record<string, EntryParts> = {}
  if (all !== undefined) {
    for (const key in source) {
      const found = collectKeys(source[key])
      keys[key] = found ?? NO_KEYS
      if (found === undefined) continue
      const settings = toEntrySettings(base, key)
      parts[key] = createEntryParts(found, base.remBase, (condition, state, interaction) =>
        toSheetStyle(source[key], settings, condition, state, interaction)
      )
    }
    linkEntries(entries, parts)
  }
  return {
    entries,
    source,
    parts,
    keys,
    isConditional: all?.isConditional ?? false,
    queries: all?.queries ?? NO_QUERIES,
    hasScheme: all?.hasScheme ?? false,
  }
}

/** The entries of `sheet` for the key of a render, with the ones that depend on the window only resolved and registered once for each set of matching queries. */
function readWindowEntries<S extends NativeSheetStyles>(
  sheet: RegisteredSheet<S>,
  key: string,
  base: SheetSettings
): { [K in keyof S]: NativeStyleObject } {
  const { entries, keys, queries, source } = sheet
  const windowKey = key.slice(0, queries.length)
  const byWindow = (sheet.byWindow ??= new Map())
  let found = byWindow.get(windowKey)
  if (found === undefined) {
    const state = readWindowState()
    const pairs = Object.entries(source).flatMap(([name, style]) =>
      keys[name].queries.length > 0 && !keys[name].isConditional
        ? [[name, toSheetStyle(style, toEntrySettings(base, name), undefined, state)]]
        : []
    )
    found = { ...entries, ...registerStyles(pairs as [string, NativeStyleObject][]) }
    linkEntries(found, sheet.parts)
    byWindow.set(windowKey, found)
  }
  return found
}

/**
 * The entries of `sheet` for the key of a render: the ones that depend on the window only as registered
 * for the matching queries, and the ones that have a `when()` or `whenScheme()` key resolved against
 * `condition` and the window (not registered: they change with the providers).
 */
function resolveEntries<S extends NativeSheetStyles>(
  sheet: RegisteredSheet<S>,
  condition: NativeCondition | undefined,
  key: string,
  base: SheetSettings
): { [K in keyof S]: NativeStyleObject } {
  const { isConditional, keys, queries, source } = sheet
  const hasQueries = queries.length > 0
  const entries = hasQueries ? readWindowEntries(sheet, key, base) : sheet.entries
  if (!isConditional) return entries
  const state = hasQueries ? readWindowState() : undefined
  const pairs = Object.entries(source).map(([name, style]) => [
    name,
    keys[name].isConditional
      ? toSheetStyle(style, toEntrySettings(base, name), condition, state)
      : entries[name],
  ])
  const resolved = Object.fromEntries(pairs) as { [K in keyof S]: NativeStyleObject }
  linkEntries(resolved, sheet.parts)
  return resolved
}

/**
 * `css()` on React Native: the styles (lists flattened, falsy values dropped), or the style of a tagged
 * template read as CSS text, each turned into a native style as a sheet entry is, merged in order with
 * the last key winning. Throws a `TypeError` for a function and for anything else that is not a style.
 */
function mergeNativeStyles(args: readonly unknown[], base: SheetSettings): NativeStyleObject {
  rejectThemedEntries(args, 'css()')
  const template = readStaticTemplate(args, 'css')
  if (!template) rejectFunctions(args, 'css')
  const styles = template ? [template] : args.flat(Infinity).filter(Boolean)
  // The development warnings name `css()`.
  const settings = { ...base, name: 'css()' }
  const merged: NativeStyleObject = {}
  for (const style of styles) {
    if (typeof style !== 'object') {
      throw new TypeError(`css(): ${JSON.stringify(style)} is not a style: give style objects.`)
    }
    assignInOrder(merged, toSheetStyle(style as Record<string, unknown>, settings))
  }
  return merged
}

/** `Global` on React Native: there are no global styles, so it renders nothing and does nothing. */
function Global<T>(_props: GlobalProps<T>): null {
  return null
}

/** `ThemeScope` on React Native: there is no wrapper to repeat, and a modal stays inside the tree, so it renders its children. */
function ThemeScope({ children }: ThemeScopeProps): ReactElement {
  return createElement(Fragment, null, children)
}

/** `useThemeClass` on React Native: there are no classes. */
function useThemeClass(): string | undefined {
  return undefined
}

/**
 * Makes the React Native styling over a holder of the base theme; the theme context is made here unless
 * given. Of `options`, `remBase`, `lengthKeys`, `animated` and `hasInputMemo` are used: a theme is converted under
 * `lengthKeys`, with `animated` the animation and transition keys run (see `Motion`), and with `hasInputMemo`
 * a styled component does not call its function styles again for the same props and theme. With `plugins`
 * (only `configure` gives them), each styled component and `useStyle` runs them over the styles it resolves.
 */
export function bindHolder<T extends object>(
  holder: ThemeHolder<T>,
  context?: Context<NativeTheme<T> | undefined>,
  options: StyleOptions<T> = {},
  plugins: readonly NativePlugin[] = []
): NativeStyle<T> {
  const { remBase = DEFAULT_REM_BASE, lengthKeys = DEFAULT_LENGTH_KEYS, animated } = options
  const { hasInputMemo } = options
  // The plugins that work on native styles: the others are for the web.
  const natives = readNativePlugins(plugins)
  // With plugins that have `native`, `useStyle` reads the direction in every render; with none, only for entries that hold a value its handler resolves.
  const useEntriesDirection: (
    entries: Record<string, NativeStyleObject>
  ) => NativeDirection | undefined = natives.length === 0 ? useHandledDirection : useDirection
  warnAboutIgnoredOptions(options)
  warnAboutDeprecatedOptions(options)
  // Steps that are a function of the theme are resolved against the base theme as it was given.
  const motion = animated?.bind({ remBase, readTheme: () => readThemeOrEmpty(holder.baseTheme) })
  const base: SheetSettings = { remBase, motion, resolvesMarked: natives.length === 0 }
  const { ThemeContext, ThemeValueProvider, useTheme, useCondition } = createThemeValue(
    holder,
    (theme: T) => toNativeTheme(theme, lengthKeys, remBase),
    context
  )

  function ThemeProvider(
    props: ThemeProviderProps<T> | ThemeSetProviderProps<T, string>
  ): ReactElement {
    return createElement(ThemeValueProvider, props as ThemeValueProviderProps<T>)
  }

  function create<K extends string>(
    styles: NativeObjectSheet<K>
  ): { readonly [P in K]: NativeSheetEntry }
  function create<K extends string>(
    styles: (theme: NativeTheme<T>) => Record<K, NativeStyleObject>
  ): NativeSheet<Record<K, NativeStyleObject>, NativeTheme<T>> &
    ThemedEntries<K, 'resolve' | 'prepare'>
  function create(
    styles:
      | NativeObjectSheet<string>
      | ((theme: NativeTheme<T>) => Record<string, NativeStyleObject>)
  ): unknown {
    if (typeof styles !== 'function') {
      // Registered with the platform when the first key is read, once. There is no theme and no condition.
      let registered: RegisteredSheet<NativeSheetStyles> | undefined
      const sheet = createLazyRecord(Object.keys(styles), (key) => {
        registered ??= register(styles as NativeSheetStyles, base)
        return registered.entries[key]
      })
      rememberHandled(sheet, styles)
      return sheet
    }
    const byTheme = new WeakMap<object, RegisteredSheet<Record<string, NativeStyleObject>>>()
    const prepare = (current: NativeTheme<T>) => {
      let sheet = byTheme.get(current)
      if (!sheet) {
        sheet = register(styles(guardTheme(current, 'StyleSheet')), base)
        byTheme.set(current, sheet)
      }
      return sheet
    }
    // `sheet.card` is a handle that a styled component resolves with `prepare` and `resolve`, as
    // `useStyle` does; on a plain View it is a `TypeError`.
    return createThemedSheet(
      {
        prepare,
        resolve(current: NativeTheme<T>, condition?: NativeCondition) {
          const sheet = prepare(current)
          return resolveEntries(sheet, condition, readMediaKey(sheet.queries, false, remBase), base)
        },
      },
      {}
    )
  }

  // The contexts and the window are read first, for every sheet, so that the hooks of a component never
  // change; an object sheet is its own registered styles, uses no theme and watches nothing.
  const useStyle = ((sheet: object) => {
    const theme = useTheme()
    const condition = useCondition()
    const prepared = isThemedSheet(sheet)
      ? (sheet as unknown as NativeSheet<NativeSheetStyles, NativeTheme<T>>).prepare(theme)
      : undefined
    const shouldWatchScheme = !!prepared?.hasScheme && condition.colorScheme === undefined
    const key = useMediaKey(prepared?.queries ?? NO_QUERIES, shouldWatchScheme, remBase)
    const entries =
      prepared === undefined
        ? (sheet as Record<string, NativeStyleObject>)
        : resolveEntries(prepared, condition, key, base)
    // The direction, read only when a plugin works on native styles or an entry holds a value that its
    // handler resolves (`dir()`), comes after the other hooks.
    const direction = useEntriesDirection(entries)
    return applyPluginsToEntries(entries, natives, direction)
  }) as NativeStyle<T>['useStyle']

  const { withTheme, withStyle } = createWrappers(useTheme, useStyle)

  return {
    styled: createStyled(useTheme, useCondition, remBase, motion, natives, hasInputMemo),
    StyleSheet: { ...platformStyleSheet, create },
    useStyle,
    useStyleValue: createUseStyleValue(motion),
    withStyle: withStyle as NativeStyle<T>['withStyle'],
    apply: (...entries) => {
      rejectThemedEntries(entries, 'apply()')
      const list = entries.filter((entry) => !!entry) as NativeStyleObject[]
      const style = dropCovered(list) as NativeStyleObject[]
      // An entry that was copied without a covered key keeps its parts.
      style.forEach((made, index) => {
        if (made !== list[index]) keepEntryParts(made, list[index])
      })
      return { style }
    },
    css: ((...args: unknown[]) => mergeNativeStyles(args, base)) as NativeStyle<T>['css'],
    ThemeProvider,
    ThemeScope,
    ThemeContext,
    useTheme,
    withTheme: withTheme as NativeStyle<T>['withTheme'],
    useThemeClass,
    themeClass: () => '',
    when: createNativeThemeKey,
    whenScheme: createSchemeKey,
    keyframes,
    globalStyles,
    Global,
  }
}

/**
 * Makes the styling of one theme shape for React Native, apart from the default one. The options are
 * those of the web, so that one call runs on both platforms, with `remBase` and `animated` added; of them
 * only `remBase`, `lengthKeys`, `animated` and `hasInputMemo` are used.
 */
export function createStyle<T extends object>(
  theme: T,
  options: StyleOptions<T> = {}
): NativeStyle<T> {
  registerLayoutDriver(options.animated)
  return bindHolder({ baseTheme: theme }, undefined, options)
}
