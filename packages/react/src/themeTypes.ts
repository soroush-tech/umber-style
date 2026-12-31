import type { ReactNode } from 'react'
import type {
  Cache,
  ColorScheme,
  GlobalInput,
  Interpolation as CoreInterpolation,
  Theme as CoreTheme,
  ThemeChoices,
  ThemeInput,
  ThemeRefs,
} from '@umber-style/core'

/**
 * The theme of the default style of this binding: what `styled`, `useTheme`, `StyleSheet` and
 * `ThemeProvider` of the default style read. It extends the core's `Theme`, so an app gives it members
 * from either module: `declare module '@umber-style/react' { interface Theme extends MyTheme {} }` for
 * React alone, or `declare module '@umber-style/core'` for a theme that every binding shares. The
 * optional member below only keeps it from being empty.
 */
export interface Theme extends CoreTheme {
  readonly _theme?: never
}

/**
 * A style in any form that `styled` takes: a style object, a `css()` result or a sheet entry, a function
 * of the props and the theme, nothing, or a list of them. The core's `Interpolation`, with this binding's
 * `Theme` unless another is given.
 */
export type Interpolation<Props = unknown, T = ThemeRefs<Theme>> = CoreInterpolation<Props, T>

/**
 * What the `theme` of a provider of the theme `T` takes: `ThemeInput<T>`. The `Theme` of the default style
 * has no member of its own until an app declares its members in it, and until then no theme of the app
 * would match it (TypeScript rejects an object that shares no member with a type whose members are all
 * optional); so while it has none, the provider takes any theme object, or a function of the theme above
 * whose parameter the app types (`(outer: AppTheme) => AppTheme`).
 */
type ProviderThemeInput<T> = [Exclude<keyof T, '_theme'>] extends [never]
  ? object | UntypedThemeFunction['derive']
  : ThemeInput<T>

/**
 * The function form of `ProviderThemeInput` for a theme with no members: its parameter is compared both
 * ways, as a method's is, so a function whose parameter the app types as its own theme is taken.
 */
interface UntypedThemeFunction {
  derive(outer: object): object
}

/** The props of `ThemeProvider`: the theme of the subtree, and on the web its color scheme and wrapper. */
export interface ThemeProviderProps<T> {
  /**
   * The theme, or the part of it that this subtree changes; or a function of the theme above (the base
   * theme, or an empty object, for the outermost provider) that returns it. It is merged over the theme above.
   */
  readonly theme: ProviderThemeInput<T>
  /** Web only. */
  readonly colorScheme?: ColorScheme
  /** Web only: a class of the wrapper of a nested provider. */
  readonly className?: string
  /**
   * Web only. Renders no element, no class and no rule: the app puts `themeClass(theme)` on an ancestor,
   * usually `<html>`. The theme still reaches the engine and the context. Without it the outermost provider
   * declares its theme on `:root`, and renders no element either.
   */
  readonly isRoot?: boolean
  /** The subtree that the theme applies to. */
  readonly children?: ReactNode
}

/**
 * The props of a `ThemeProvider` that has several named themes: `themes` instead of `theme`. `N` is the
 * names of `themes`, inferred from the keys; `defaultTheme`, `theme`, `colorSchemes` and `system` take
 * those names only. A name cannot be `system`, which `defaultTheme` takes to follow the system's colour scheme.
 */
export interface ThemeSetProviderProps<T, N extends string = string> {
  /** One theme for each name, each merged over the theme above as `theme` is. */
  readonly themes: { readonly [K in N]: K extends 'system' ? never : ProviderThemeInput<T> }
  /**
   * The name shown while nothing else is chosen, or `'system'` to follow the system's colour scheme. The
   * outermost provider may leave it out: it is `'system'` when `system` is given, else the first name. Required on a provider with a `switchKey` (a `TypeError` at
   * run time without it). A nested provider that follows the switch above may leave it out: it takes that
   * switch's default, the page's or the nearest `switchKey` provider's, `'system'` included.
   */
  readonly defaultTheme?: NoInfer<N> | 'system'
  /**
   * The name to show, which controls the provider: it follows this prop, not the switch. Without it the
   * outermost provider is the switch of the page and a provider with a `switchKey` follows its own switch.
   */
  readonly theme?: NoInfer<N>
  /**
   * A nested provider only: a key, unique in the app, that makes this provider a switch of its own.
   * `useSwitchTheme(switchKey)` finds it by the key, which has nothing to do with the names. A nested
   * provider without one follows the nearest switch above; the outermost one is the page's.
   */
  readonly switchKey?: string
  /** Web only: the color scheme of each name. By default `light` and `dark` (and the names `system` picks) have their own. */
  readonly colorSchemes?: { readonly [K in NoInfer<N>]?: ColorScheme }
  /**
   * Turns on following the device: `true` for the themes named `light` and `dark`, or the two names that a
   * light and a dark preference pick. Left out, the device is followed only with `defaultTheme="system"`,
   * and a follower takes that of the switch above. Without it the CSS has no `prefers-color-scheme` rule,
   * `'system'` cannot be chosen, and the attribute always holds a name.
   */
  readonly system?: boolean | { readonly light: NoInfer<N>; readonly dark: NoInfer<N> }
  /** The attribute of the element that holds the name. Default `data-theme`. */
  readonly attribute?: `data-${string}`
  /** The `localStorage` key of the stored choice. Default `umber-theme`. */
  readonly storageKey?: string
  /**
   * Web only. The theme choices of the request, from a server that knows them: it renders them, and the
   * browser corrects what is stale before the paint. Give the same on both sides. A provider passes them to
   * the providers below it; a controlled provider keeps its `theme`.
   */
  readonly choices?: ThemeChoices
  readonly colorScheme?: never
  readonly isRoot?: never
  /** Web only: a class of the wrapper of a nested provider. */
  readonly className?: string
  /** The subtree that the themes apply to. */
  readonly children?: ReactNode
}

/**
 * The theme set of a provider that was given `themes`: what `themeScript` needs (the same names, default,
 * attribute, storage key and system choice, so `<ThemeScript {...set} />` takes it) and the whole merged
 * theme of each name. Below a nested provider it is that provider's set, for the names the provider has.
 */
export interface ThemeSet<T> {
  readonly names: readonly string[]
  readonly defaultTheme: string
  readonly attribute: string
  readonly storageKey: string
  /** The names the device's preferences pick; undefined where the device is not followed. */
  readonly system: { readonly light: string; readonly dark: string } | undefined
  /** The color scheme of each name that has one. */
  readonly colorSchemes: Readonly<Record<string, ColorScheme>>
  /** The theme of each name, merged over the theme above. */
  readonly themes: Readonly<Record<string, T>>
}

/** The names of `themes`, the object that a provider was given as `themes`. */
export type SwitchThemeName<Themes> = keyof Themes & string

/** What `useSwitchTheme` returns: the chosen name (`'system'` while the switch follows the device), and the function that chooses another. */
export type SwitchThemeResult<Themes> = readonly [
  name: SwitchThemeName<Themes> | 'system' | undefined,
  setTheme: (name: SwitchThemeName<Themes> | 'system') => void,
]

/** What `useSelectTheme` returns: what `useSwitchTheme` does, and the names to choose from. */
export type SelectThemeResult<Themes> = readonly [
  current: SwitchThemeName<Themes> | 'system' | undefined,
  setTheme: (name: SwitchThemeName<Themes> | 'system') => void,
  themes: readonly (SwitchThemeName<Themes> | 'system')[],
]

/** The props of `ThemeScope`. */
export interface ThemeScopeProps {
  /** The content to wrap in the wrapper of the nearest nested provider: what a portal renders elsewhere. */
  readonly children?: ReactNode
}

/** The props of `CacheProvider`. */
export interface CacheProviderProps {
  /** The cache of the subtree: one that `createCache` of `@umber-style/cache` (or of the core) made. */
  readonly value: Cache
  /** The subtree whose rules go to `value`. */
  readonly children?: ReactNode
}

/** The props of `Global`. */
export interface GlobalProps<T> {
  /**
   * The global styles: a handle that `globalStyles` made, a style object, a function of the theme, or a
   * list of them, written in the order of the list. A function of the theme reads the nearest provider:
   * tokens are references, raw keys (`breakpoints`) are its real values.
   */
  readonly styles: GlobalInput<T>
}

/** The props of `ThemeProvider` on the web: those of every platform, and the element of the wrapper. */
export interface WebThemeProviderProps<T> extends ThemeProviderProps<T> {
  /** The element of the wrapper of a nested provider. Default 'div'. */
  readonly as?: string
}

/** The props of a `ThemeProvider` of a set on the web: those of every platform, and the element of the wrapper. */
export interface WebThemeSetProviderProps<
  T,
  N extends string = string,
> extends ThemeSetProviderProps<T, N> {
  /** The element of the wrapper of a nested provider. Default 'div'. */
  readonly as?: string
}
