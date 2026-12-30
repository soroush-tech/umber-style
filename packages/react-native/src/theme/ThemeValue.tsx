'use client'

import { createContext, use, useContext, useMemo, type Context, type ReactNode } from 'react'
import {
  type ColorScheme,
  type DeepPartial,
  type SystemNames,
  type ThemeInput,
} from '@umber-style/core'
import {
  mergeTheme,
  readSwitchKey,
  readThemeOrEmpty,
  readThemeSet,
  resolveThemeInput,
  SYSTEM_THEME,
  type ThemeSetProps,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import { readSchemeName, type NativeCondition } from '../state'
import { guardTheme } from '../window'
import type { NativeTheme } from '../native'
import type { ThemeSet } from '../types'
import { useDeviceScheme, useSwitchName } from './useSwitchName'

/**
 * The name that a provider with the set `set` shows whatever the device says: the one `chosen` (by its
 * `theme` prop or its switch), else the one the provider above shows (`aboveName`; none for a provider that
 * holds a switch) when this set has it, else its default. Undefined when the platform's color scheme decides:
 * `'system'` chosen, or nothing chosen under a `'system'` default.
 */
function readFixedName(
  set: ThemeSetSettings,
  chosen: string | undefined,
  aboveName: string | undefined
): string | undefined {
  if (chosen === SYSTEM_THEME) return undefined
  if (chosen !== undefined) return chosen
  if (aboveName !== undefined && set.names.includes(aboveName)) return aboveName
  return set.defaultTheme === SYSTEM_THEME ? undefined : set.defaultTheme
}

/**
 * The props of the provider that `createThemeValue` makes, which `ThemeProvider` renders: one `theme`, or
 * `themes` (a set of named themes, see `ThemeSetProps`).
 */
export interface ThemeValueProviderProps<T> extends Omit<ThemeSetProps, 'theme' | 'themes'> {
  /** The theme of this subtree, or a function of the theme above: merged over the theme above. With `themes`, the name to show: it controls the provider. */
  readonly theme?: ThemeInput<T> | string
  /** One theme for each name: with it the provider has a set of themes instead of `theme`. */
  readonly themes?: Readonly<Record<string, ThemeInput<T>>>
  /** The color scheme of this subtree, for `whenScheme`; `light dark` and nothing keep the one above. */
  readonly colorScheme?: ColorScheme
  /** The subtree that the theme applies to. */
  readonly children?: ReactNode
}

/** What a provider with `themes` gives below it: its set, and the name it shows now. */
export interface ThemeSetValue<T> extends ThemeSet<T> {
  /** The name this subtree shows: its `theme` prop, else its switch, else (a follower) the one the set above shows, else the default (the system's choice for `'system'`). */
  readonly name: string
}

/** Where the base theme lives while no provider is above: given by the app (`createStyle(theme)`, `configure({ theme })`), never by a provider. */
export interface ThemeHolder<T> {
  baseTheme: T | undefined
}

/**
 * The contexts of the engine: the real theme values (`ThemeContext`, made here unless given; the base
 * theme of `holder`, else an empty object, where there is no provider), and what a condition is matched
 * against. A theme is held as React Native takes it: `convert` makes that of each theme object once, and
 * the result is remembered for that object. A provider merges, and a function theme receives, the theme
 * as it was given, not the converted one, so that one source does the same on both platforms.
 */
export function createThemeValue<T extends object>(
  holder: ThemeHolder<T>,
  convert: (theme: T) => NativeTheme<T>,
  ThemeContext: Context<NativeTheme<T> | undefined> = createContext<NativeTheme<T> | undefined>(
    undefined
  )
) {
  const ConditionContext = createContext<NativeCondition | undefined>(undefined)
  const SetContext = createContext<ThemeSetValue<T> | undefined>(undefined)
  const nativeByTheme = new WeakMap<object, NativeTheme<T>>()
  const themeByNative = new WeakMap<object, T>()

  /** `theme` converted, once for each theme object. */
  const toNative = (theme: T): NativeTheme<T> => {
    let native = nativeByTheme.get(theme)
    if (native === undefined) {
      native = convert(theme)
      nativeByTheme.set(theme, native)
      themeByNative.set(native, theme)
    }
    return native
  }

  /** The theme where no provider is above: the base theme given by the app, or the empty theme. */
  const readOwnTheme = () => readThemeOrEmpty(holder.baseTheme)

  function ThemeValueProvider(props: ThemeValueProviderProps<T>) {
    const { theme, themes, colorScheme, children } = props
    const above = useContext(ThemeContext)
    const outerSet = useContext(SetContext)
    // The theme above as it was given; a value that an app put in the context itself is taken as it is.
    const outer =
      above === undefined ? holder.baseTheme : (themeByNative.get(above) ?? (above as T))
    const outerScheme = useContext(ConditionContext)?.colorScheme
    // Every build throws for a set that cannot be one; a provider given `theme` alone gets undefined.
    // A follower given no `defaultTheme` takes the default of the set above.
    const read = readThemeSet(props, {
      isOutermost: above === undefined,
      inheritedDefault: outerSet?.defaultTheme,
      inheritedSystem: outerSet?.system,
    })
    const readKey = read && JSON.stringify(read)
    const set = useMemo(() => read, [readKey]) // eslint-disable-line react-hooks/exhaustive-deps
    // The name shown: a provider that stays on one, else the one above (a nested set), else the default.
    const hasSwitch = set !== undefined && (above === undefined || set.switchKey !== undefined)
    const controlled = set !== undefined && typeof theme === 'string' ? theme : undefined
    const stored = useSwitchName({
      key: readSwitchKey(hasSwitch, above === undefined, set?.switchKey),
      set,
      controlled,
    })
    const fixed =
      set && readFixedName(set, controlled ?? stored, hasSwitch ? undefined : outerSet?.name)
    // A provider that follows the device renders again when the platform's color scheme changes.
    const deviceScheme = useDeviceScheme(set !== undefined && fixed === undefined)
    // With no fixed name the set follows the device, so it has the names of `system`.
    const name =
      set && (fixed ?? (set.system as SystemNames)[deviceScheme === 'dark' ? 'dark' : 'light'])
    const givens = useMemo((): Record<string, DeepPartial<T>> => {
      const resolve = (input: ThemeInput<T> | undefined) =>
        resolveThemeInput(input as ThemeInput<T>, readThemeOrEmpty(outer), guardTheme)
      if (themes === undefined) return { '': resolve(theme as ThemeInput<T>) }
      return Object.fromEntries(Object.keys(themes).map((each) => [each, resolve(themes[each])]))
    }, [theme, themes, outer])
    const given = givens[name ?? '']
    // A provider with a switch starts from the theme that its name has above, so that it never mixes with the page.
    const base =
      (set?.switchKey === undefined ? undefined : outerSet?.themes[name as string]) ?? outer
    const value = useMemo(() => toNative(mergeTheme(base, given)), [base, given])
    const mergedByName = useMemo((): Record<string, T> => {
      if (set === undefined) return {}
      return Object.fromEntries(
        set.names.map((each) => [each, mergeTheme(outerSet?.themes[each] ?? outer, givens[each])])
      ) as Record<string, T>
    }, [set, outer, outerSet, givens])
    const setValue = useMemo(
      (): ThemeSetValue<T> | undefined =>
        set && {
          names: set.names,
          defaultTheme: set.defaultTheme,
          attribute: set.attribute,
          storageKey: set.storageKey,
          system: set.system,
          colorSchemes: set.colorSchemes,
          themes: mergedByName,
          name: name as string,
        },
      [set, mergedByName, name]
    )
    const scheme =
      readSchemeName(set === undefined ? colorScheme : set.colorSchemes[name as string]) ??
      outerScheme
    const shownName = name ?? outerSet?.name
    const condition = useMemo(
      () => ({ theme: given, colorScheme: scheme, name: shownName }),
      [given, scheme, shownName]
    )
    return (
      <ThemeContext.Provider value={value}>
        <SetContext.Provider value={setValue ?? outerSet}>
          <ConditionContext.Provider value={condition}>{children}</ConditionContext.Provider>
        </SetContext.Provider>
      </ThemeContext.Provider>
    )
  }

  // Both are read with `use`: a styled component calls them in the renders whose `style` needs them only.

  /** The theme of the nearest provider, the base theme, or an empty object, converted. */
  function useTheme(): NativeTheme<T> {
    return use(ThemeContext) ?? toNative(readOwnTheme())
  }

  /** What `when()` and `whenScheme()` keys are matched against: the nearest provider, or the base theme with no color scheme. */
  function useCondition(): NativeCondition {
    return use(ConditionContext) ?? { theme: holder.baseTheme, colorScheme: undefined }
  }

  return { ThemeContext, SetContext, ThemeValueProvider, useTheme, useCondition }
}
