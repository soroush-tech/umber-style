/** The two color schemes that a condition can name. */
export type SchemeName = 'light' | 'dark'

/** The key of a style that applies when the nearest theme is the one with this theme class: `@theme <themeClass>`. */
export type ThemeKey = `@theme ${string}`

/** The key of a style that applies when the nearest color scheme is this one: `@scheme dark`. */
export type SchemeKey = `@scheme ${SchemeName}`

/** What a condition key stands for. */
export type Condition =
  | { readonly kind: 'theme'; readonly id: string }
  | { readonly kind: 'name'; readonly name: string }
  | { readonly kind: 'scheme'; readonly scheme: SchemeName }

/**
 * The theme set of the page, as the conditions read it: the attribute that holds the name of the theme,
 * the color scheme of each name that has one, and what the page shows while it has no attribute: the
 * name of its default, or, for `'system'`, the names that the system's color scheme picks.
 */
export interface ThemeSetScope {
  /** The attribute of the name on `<html>`, `data-theme` by default. */
  readonly attribute: string
  /** The color scheme of each name that has `light` or `dark`. */
  readonly schemes: Readonly<Record<string, SchemeName>>
  /** The name shown with no attribute; undefined when the default is `'system'`. */
  readonly defaultName: string | undefined
  /** The names that `'system'` picks for a light and a dark preference; undefined when the default is a name. */
  readonly system: { readonly light: string; readonly dark: string } | undefined
  /**
   * The names that an element marked `system` shows for a light and a dark preference: under a named default
   * whose set has both, where `system` can be chosen. Undefined where no element is marked.
   */
  readonly follow?: { readonly light: string; readonly dark: string }
}

/** The names a scope is written with: the prefix of the cache, whether `@scope` is used, and the theme set of the page. */
export interface Scoping {
  /** The prefix of the cache; the marker classes start with it. */
  readonly prefix: string
  /** Whether a conditional rule is written with `@scope`. Without it, a plain descendant selector. */
  readonly hasScope: boolean
  /** The theme set of the page, once its provider has declared it; conditions then read the attribute too. */
  themeSet?: ThemeSetScope
}

/** The scoping of a cache that gave none: the default prefix, with `@scope`. */
export const DEFAULT_SCOPING: Scoping = { prefix: 'css', hasScope: true }

const THEME_KEY = '@theme '
const SCHEME_KEY = '@scheme '

/** The key for "the nearest theme is the one of this theme class". */
export function createThemeKey(themeClass: string): ThemeKey {
  return `${THEME_KEY}${themeClass}`
}

/** The attribute that a name condition reads while no provider has declared another: the default of the theme set. */
export const DEFAULT_SCOPE_ATTRIBUTE = 'data-theme'

const NAME_PREFIX = 'name:'
const NAME_PATTERN = /^[\w-]+$/

/**
 * The key for "the nearest switch shows the theme named `name`": a `ThemeKey` whose id is `name:<name>`,
 * which no theme class has (an id never holds a colon). Throws a `TypeError` for a name that is not
 * letters, digits, underscores and hyphens: it is written into an attribute selector.
 */
export function createThemeNameKey(name: string): ThemeKey {
  if (!NAME_PATTERN.test(name)) {
    throw new TypeError(
      `when("${name}"): a theme name is letters, digits, underscores and hyphens.`
    )
  }
  return createThemeKey(`${NAME_PREFIX}${name}`)
}

/** The key for "the nearest color scheme is this one". */
export function createSchemeKey(scheme: SchemeName): SchemeKey {
  return `${SCHEME_KEY}${scheme}`
}

/** The condition a style key stands for, or undefined for any other key. */
export function readCondition(key: string): Condition | undefined {
  if (key.startsWith(THEME_KEY)) {
    const id = key.slice(THEME_KEY.length)
    if (!id.startsWith(NAME_PREFIX)) return { kind: 'theme', id }
    const name = id.slice(NAME_PREFIX.length)
    return NAME_PATTERN.test(name) ? { kind: 'name', name } : undefined
  }
  if (key.startsWith(SCHEME_KEY)) {
    const scheme = key.slice(SCHEME_KEY.length)
    if (scheme === 'light' || scheme === 'dark') return { kind: 'scheme', scheme }
  }
  return undefined
}

/** The class that every element with a theme carries, so that it can be a scope limit. */
export function getBoundaryClass(prefix: string): string {
  return `${prefix}-boundary`
}

/** The class of an element whose theme has a color scheme of its own. */
export function getSchemeClass(prefix: string, scheme: SchemeName): string {
  return `${prefix}-scheme-${scheme}`
}

/**
 * The class string of a theme: its theme class, the boundary marker, and, when its color scheme is
 * `light` or `dark`, the scheme marker. `light dark` and no scheme have no scheme marker.
 */
export function createThemeClassName(prefix: string, id: string, colorScheme?: string): string {
  const scheme = colorScheme === 'light' || colorScheme === 'dark' ? colorScheme : undefined
  return [id, getBoundaryClass(prefix), scheme && getSchemeClass(prefix, scheme)]
    .filter(Boolean)
    .join(' ')
}

/**
 * `rules` for the elements below the elements that match `start`, down to but not into the elements
 * that match `limits`: `@scope (start) to (limits){rules}`. A limit is relative to the scope root, so
 * the root is never cut off by its own marker (checked in a browser: `to (.x)` and `to (:scope .x)` agree).
 */
export function createScopeRule(start: string, limits: string, rules: readonly string[]): string {
  return `@scope (${start}) to (${limits}){${rules.join('')}}`
}

/**
 * The selector that matches an element with no scheme marker on it or above it, and, with `attribute`,
 * no element with that attribute on it or above it. Its specificity is 0.
 */
export function createNoSchemeGuard(prefix: string, attribute?: string): string {
  const markers = [getSchemeClass(prefix, 'light'), getSchemeClass(prefix, 'dark')].map(
    (name) => `.${name}`
  )
  const nested = markers.map((marker) => `${marker} *`)
  const named = attribute === undefined ? [] : [`[${attribute}]`, `[${attribute}] *`]
  return `:where(:not(${[...markers, ...nested, ...named].join(',')}))`
}

/** The selector that matches an element with no element above it, or itself, that has `attribute`. Its specificity is 0. */
export function createNoAttributeGuard(attribute: string): string {
  return `:where(:not([${attribute}],[${attribute}] *))`
}
