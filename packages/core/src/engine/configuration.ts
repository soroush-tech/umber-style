import { isDevelopment } from '../dev'
import { readSharedState } from '../state'
import { setChoiceTakers, type ThemeChoiceTaker } from '../theme'

/** `process` where there is one, as `../dev/devChecks.ts` declares it. */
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

/**
 * The options as they are compared: a cache is its key (its prefix), which a module that runs again makes
 * anew; a plugin is its name, as the stamp of the options has it, since each bundle of an app compiles
 * the code of a plugin into a function of other source text.
 */
function toComparable(options: Options): Options {
  const { cache, plugins } = options as {
    cache?: { prefix?: unknown }
    plugins?: readonly { name?: unknown }[]
  }
  const comparable = cache === undefined ? options : { ...options, cache: cache.prefix }
  return Array.isArray(plugins)
    ? { ...comparable, plugins: plugins.map((plugin) => plugin.name) }
    : comparable
}

/** Whether two sets of options of `configure` are the same by value: the same prefix, cache key, theme, modes and the rest, functions by their source text. */
export function isSameConfiguration(first: object, second: object): boolean {
  return isSameValue(toComparable(first as Options), toComparable(second as Options), new Set())
}

/**
 * Whether this is a development build. What `isDevelopment()` reads is written out in front of it, so
 * that a bundler that writes in production for `process.env.NODE_ENV` leaves the replacing, its warning
 * and its text out of the bundle. It is read in a `try` like `isDevelopment()`, not behind a
 * `typeof process` test: a bundler that replaces `process.env.NODE_ENV` in a browser defines no
 * `process`, and the replaced text must count; where there is neither, it is not a development build.
 */
function isDevBuild(): boolean {
  try {
    return process.env.NODE_ENV !== 'production' && isDevelopment()
  } catch {
    return false
  }
}

/**
 * Whether a second call with other options is compared: a development or a test build. Anywhere else
 * (production, no `NODE_ENV`, no `process` and no replacement) the first call wins. Read in a `try` and
 * written out like `isDevBuild`, so that a production bundle leaves the comparison, the replacing and its
 * warning out, and a bundler's replacement counts where there is no `process`.
 */
function isDevOrTestBuild(): boolean {
  try {
    return process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'
  } catch {
    return false
  }
}

/** What a default style tells its configuration about itself. */
export interface ConfigurationHooks {
  /** Whether the default style is bound already: its first render, theme read or `getEngine()` has come. */
  isBound(): boolean
  /** Throws away what is bound, so that the next use binds again with the options now held (development, and `resetForTests`). */
  replace(): void
}

/**
 * Notes where the default style is used for the first time, as the stack of the code that binds it, so
 * that the error of a late `configure` names the import to move. In development and test only: anywhere
 * else nothing is read or kept. It is one string for the program, cleared by `resetConfiguration`.
 */
export function noteFirstUse(): void {
  if (!isDevBuild()) return
  const { use } = readConfiguration()
  if (use.firstUse !== undefined) return
  // Ten frames, the default, can end inside a framework that renders, before the module that asked.
  const traced = Error as { stackTraceLimit?: number }
  const { stackTraceLimit } = traced
  traced.stackTraceLimit = 50
  // Only the stack is read: the line that names the error, where an engine writes one, is cut off.
  use.firstUse = new Error('first use of the default style').stack?.replace(/^Error: .*\n/, '')
  traced.stackTraceLimit = stackTraceLimit
}

/** The message of a `configure` that comes after a default style was used. */
function describeLateConfigure(): string {
  const { firstUse } = readConfiguration().use
  const where =
    firstUse === undefined ? '' : `\nThe default style was first used here:\n${firstUse}`
  return `configure must be called before the default style is used. Call it in a module of its own, and import that module first in the entry.${where}`
}

/** The options that hold a cache: the cache itself, and an engine to share, which writes to one. */
const CACHE_KEYS = ['cache', 'engine'] as const

/** The prefix of the cache that `value`, a `cache` or an `engine` option, writes to. */
function readPrefix(value: unknown): unknown {
  const holder = value as { prefix?: unknown; cache?: { prefix?: unknown } }
  return holder.cache === undefined ? holder.prefix : holder.cache.prefix
}

/**
 * The options that a default style reads: `kept`, those of the first call, with the cache (and the
 * engine) that the style's own call gave in `given`. Only a cache of the same prefix takes the place of
 * one that is kept, and none is added or taken away; `kept` itself when nothing changes.
 */
function withOwnCaches(kept: object, given: object): object {
  const own: Options = {}
  for (const key of CACHE_KEYS) {
    const first = (kept as Options)[key]
    const mine = (given as Options)[key]
    if (first && mine && first !== mine && readPrefix(first) === readPrefix(mine)) own[key] = mine
  }
  return Object.keys(own).length === 0 ? kept : { ...kept, ...own }
}

/** The options `configure` keeps, and the rule for a second call. */
export interface Configuration<O extends object> {
  /** The options given, with the cache of this style's own call; `{}` while `configure` was not called. */
  read(): O
  /** Whether `configure` was called. */
  readonly isConfigured: boolean
  /** Gives the options: see `createConfiguration`. */
  set(options: O): void
}

/** What every default style of the program shares: the options, whether they were given, and the styles that read them. */
interface SharedConfiguration {
  options: object
  isConfigured: boolean
  styles: Set<ConfigurationHooks>
  /** What helpers noted about their use before `configure` could be called (see `readConfigurationUse`). */
  use: Record<string, unknown> & {
    /** The stack of the first use of a default style (`noteFirstUse`). */
    firstUse?: string
  }
}

/** The configuration of the program, made by the first copy that asks and read by every default style of every binding. */
function readConfiguration(): SharedConfiguration {
  return readSharedState<SharedConfiguration>('core.configuration@1', () => ({
    options: {},
    isConfigured: false,
    styles: new Set(),
    use: {},
  }))
}

/**
 * A record beside the options, for what is noted without `configure`: what a helper with no style to ask
 * did, so that `configure` can tell it came too late (`rem()` of React Native notes its base), and the
 * animation driver of a `createStyle` of React Native, which `useLayoutTransition` reads. It is shared by
 * every copy of the packages and cleared with the options by `resetConfiguration`.
 */
export function readConfigurationUse(): Record<string, unknown> {
  return readConfiguration().use
}

/** The options of `configure` of the program, `{}` while it was not called: a plain read, for code that has no hook (a helper that is no component). */
export function readConfigurationOptions(): Record<string, unknown> {
  return readConfiguration().options as Record<string, unknown>
}

/**
 * What `configure` of a default style keeps: one configuration for the whole program, in the registry
 * that every copy of the packages shares, so that a call from any binding or copy configures all of them
 * (the server components build, the server render of the same page, React Native, Vue). The first call
 * records the options, and throws when any default style is bound already. A later call is compared only
 * in a development or test build: the same options by value (`isSameConfiguration`) do nothing; other
 * options throw in test, and in development they replace the first ones, with one warning, and `replace`
 * of the hooks of every style that is bound lets it bind again, so that a theme module that runs again
 * after a hot reload applies. Anywhere else a later call does nothing and the first call wins: two bundles
 * of one app, each with its own minified copy of the theme module, give options that cannot be compared.
 *
 * The one exception is the cache: each default style keeps the one that its own call gave
 * (`withOwnCaches`). The two builds of a server of server components are two default styles, and a cache
 * they shared would know, in the server render, classes that the browser never made (#376).
 */
export function createConfiguration<O extends object>(hooks: ConfigurationHooks): Configuration<O> {
  const shared = readConfiguration()
  shared.styles.add(hooks)
  // What this style reads in place of the shared options `of`, once it has called `set` itself. Other
  // options, or a reset, are another object, so it holds no longer than the options it was made for.
  let own: { of: object; options: object } | undefined
  /** Notes the caches of this style's own call: the first one for the options that are kept. */
  const keepOwn = (given: object) => {
    const { options } = shared
    if (own?.of !== options) own = { of: options, options: withOwnCaches(options, given) }
  }
  return {
    read: () => (own?.of === shared.options ? own.options : shared.options) as O,
    get isConfigured() {
      return shared.isConfigured
    },
    set(next) {
      if (!shared.isConfigured) {
        if ([...shared.styles].some((style) => style.isBound())) {
          throw new Error(describeLateConfigure())
        }
      } else if (!isDevOrTestBuild() || isSameConfiguration(shared.options, next)) {
        keepOwn(next)
        return
      } else if (!isDevBuild()) {
        throw new Error('configure was already called.')
      } else {
        console.warn(
          '[umber-style] configure was called again with other options, and they replace the first ones. This happens in development only (a hot reload of the module that configures); in tests a second call with other options throws, and in production the first call wins. Configure once, in the module that holds the theme.'
        )
        for (const style of shared.styles) if (style.isBound()) style.replace()
      }
      shared.options = next
      shared.isConfigured = true
      setChoiceTakers((next as { plugins?: readonly ThemeChoiceTaker[] }).plugins)
      keepOwn(next)
    },
  }
}

/**
 * Forgets the options of `configure` and unbinds every default style, so that a test file configures its
 * own. It is `resetForTests` of `@umber-style/core/testing`, which refuses to run in production.
 */
export function resetConfiguration(): void {
  const shared = readConfiguration()
  shared.options = {}
  shared.isConfigured = false
  shared.use = {}
  setChoiceTakers()
  for (const style of shared.styles) style.replace()
}

/** The options already warned about, so that a style that reads the theme at every bind warns once. */
const warnedOptions = new WeakSet<object>()

/**
 * The theme that a default style with no provider above reads, from the options of `configure`:
 * `serverTheme`, else `theme`, its deprecated alias. When both are given `serverTheme` wins, and in
 * development one warning says that `theme` is ignored.
 */
export function pickServerTheme<T>(options: { serverTheme?: T; theme?: T }): T | undefined {
  const { serverTheme, theme } = options
  if (
    serverTheme !== undefined &&
    theme !== undefined &&
    isDevBuild() &&
    !warnedOptions.has(options)
  ) {
    warnedOptions.add(options)
    console.warn(
      '[umber-style] configure() was given both serverTheme and theme, which is its deprecated alias: serverTheme is read, and theme is ignored. Give serverTheme only.'
    )
  }
  return serverTheme ?? theme
}
