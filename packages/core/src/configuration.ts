import { isDevelopment } from './devChecks'

/** `process` where there is one, as `devChecks.ts` declares it. */
declare const process: { env: { NODE_ENV?: string } }

/** The options a default style is configured with, as far as the comparison reads them. */
type Options = Record<PropertyKey, unknown>

/** Whether `value` is an array or an object made by a literal or with no prototype: what a comparison walks into. */
function isContainer(value: unknown): value is Record<PropertyKey, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null || Array.isArray(value)
}

/** The own keys of `value` that hold something: strings and symbols (a mark is one), a key set to undefined left out. */
function readKeys(value: Record<PropertyKey, unknown>): PropertyKey[] {
  return Reflect.ownKeys(value).filter((key) => value[key] !== undefined)
}

/**
 * Whether two values are the same by value: equal, or arrays and plain objects with the same keys (symbol
 * keys too, which is where a mark of a theme is) and the same members, or functions with the same source
 * text. A class instance, an engine, a map is the same only when it is the same object. `ancestors`
 * holds the objects of the first value being walked, so a cycle ends the walk.
 */
function isSameValue(first: unknown, second: unknown, ancestors: Set<object>): boolean {
  if (Object.is(first, second)) return true
  if (typeof first === 'function' && typeof second === 'function') {
    return String(first) === String(second)
  }
  if (!isContainer(first) || !isContainer(second)) return false
  if (Array.isArray(first) !== Array.isArray(second)) return false
  if (ancestors.has(first)) return true
  const keys = readKeys(first)
  const others = readKeys(second)
  if (keys.length !== others.length) return false
  ancestors.add(first)
  const isSame = keys.every(
    (key) => others.includes(key) && isSameValue(first[key], second[key], ancestors)
  )
  ancestors.delete(first)
  return isSame
}

/** The options as they are compared: a cache is its key (its prefix), which a module that runs again makes anew. */
function toComparable(options: Options): Options {
  const { cache } = options as { cache?: { prefix?: unknown } }
  return cache === undefined ? options : { ...options, cache: cache.prefix }
}

/** Whether two sets of options of `configure` are the same by value: the same prefix, cache key, theme, modes and the rest, functions by their source text. */
export function isSameConfiguration(first: object, second: object): boolean {
  return isSameValue(toComparable(first as Options), toComparable(second as Options), new Set())
}

/**
 * Whether this is a development build. What `isDevelopment()` reads is written out in front of it, so
 * that a bundler that writes in production for `process.env.NODE_ENV` leaves the replacing, its warning
 * and its text out of the bundle.
 */
function isDevBuild(): boolean {
  return (
    typeof process === 'object' &&
    process.env != null &&
    process.env.NODE_ENV !== 'production' &&
    isDevelopment()
  )
}

/** What a default style tells its configuration about itself. */
export interface ConfigurationHooks {
  /** Whether the default style is bound already: its first render, theme read or `getEngine()` has come. */
  isBound(): boolean
  /** Throws away what is bound, so that the next use binds again with the options now held (development only). */
  replace(): void
}

/** The options `configure` keeps, and the rule for a second call. */
export interface Configuration<O extends object> {
  /** The options given, or `{}` while `configure` was not called. */
  read(): O
  /** Whether `configure` was called. */
  readonly isConfigured: boolean
  /** Gives the options: see `createConfiguration`. */
  set(options: O): void
}

/**
 * What `configure` of a default style keeps. The first call records the options, and throws when the style
 * is bound already. A later call with the same options by value (`isSameConfiguration`) does nothing.
 * Other options: in development they replace the first ones, with one warning, and `replace` of the hooks
 * lets the style bind again, so that a theme module that runs again after a hot reload applies; anywhere
 * else it throws.
 */
export function createConfiguration<O extends object>({
  isBound,
  replace,
}: ConfigurationHooks): Configuration<O> {
  let options = {} as O
  let isConfigured = false
  return {
    read: () => options,
    get isConfigured() {
      return isConfigured
    },
    set(next) {
      if (!isConfigured) {
        if (isBound()) throw new Error('configure must be called before the default style is used.')
      } else if (isSameConfiguration(options, next)) {
        return
      } else if (!isDevBuild()) {
        throw new Error('configure was already called.')
      } else {
        console.warn(
          '[umber-style] configure was called again with other options, and they replace the first ones. This happens in development only (a hot reload of the module that configures); in production a second call with other options throws. Configure once, in the module that holds the theme.'
        )
        replace()
      }
      options = next
      isConfigured = true
    },
  }
}

/**
 * The theme that a default style with no provider above reads, from the options of `configure`:
 * `serverTheme`, else `theme`, its deprecated alias. When both are given `serverTheme` wins, and in
 * development one warning says that `theme` is ignored.
 */
export function pickServerTheme<T>(options: { serverTheme?: T; theme?: T }): T | undefined {
  const { serverTheme, theme } = options
  if (serverTheme !== undefined && theme !== undefined && isDevBuild()) {
    console.warn(
      '[umber-style] configure() was given both serverTheme and theme, which is its deprecated alias: serverTheme is read, and theme is ignored. Give serverTheme only.'
    )
  }
  return serverTheme ?? theme
}
