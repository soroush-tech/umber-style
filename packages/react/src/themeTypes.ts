import type { ReactNode } from 'react'
import type {
  Cache,
  ColorScheme,
  GlobalInput,
  Interpolation as CoreInterpolation,
  Theme as CoreTheme,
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
