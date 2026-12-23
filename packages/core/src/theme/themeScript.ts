/** What `themeScript` is given. */
export interface ThemeScriptOptions {
  /** Every theme name the page can show. A stored choice is accepted only when it is one of these. */
  readonly names: readonly string[]
  /**
   * The default of the provider: one of `names`, or `'system'` to follow the system's colour scheme. The
   * script writes it when nothing valid is stored (not `'system'`, which the CSS follows). Left out it is
   * `'system'` when `system` is given, else the first of `names`.
   */
  readonly defaultTheme?: string
  /** The attribute of `<html>` that gets the name. Default `data-theme`. Must be `data-` and lowercase letters, digits and hyphens. */
  readonly attribute?: string
  /** The `localStorage` key that holds the stored choice. Default `umber-theme`. */
  readonly storageKey?: string
  /**
   * Turns on following the device: `true` for the themes named `light` and `dark`, or the two names that a
   * light and a dark preference pick; both must be in `names`. Left out (or `false`) the device is followed
   * only with `defaultTheme: 'system'`.
   */
  readonly system?: SystemOption
}

/** What `system` takes: `true` for `light` and `dark`, or the two names. */
export type SystemOption = boolean | SystemNames

/** The two names that a light and a dark preference of the device pick. */
export interface SystemNames {
  readonly light: string
  readonly dark: string
}

/** The attribute that `themeScript` sets when `attribute` is not given. */
export const DEFAULT_THEME_ATTRIBUTE = 'data-theme'
/** The `localStorage` key that `themeScript` reads when `storageKey` is not given. */
export const DEFAULT_THEME_STORAGE_KEY = 'umber-theme'

/** What an attribute of `themeScript` must match. */
export const THEME_ATTRIBUTE_PATTERN = /^data-[a-z0-9-]+$/
/** The `defaultTheme` that follows the system's colour scheme; not a theme name. */
export const SYSTEM_THEME = 'system'

/** What a theme name must match: it goes into a CSS attribute selector. */
export const THEME_NAME_PATTERN = /^[A-Za-z0-9_-]+$/

/**
 * The text of a script that puts a name on `element`, an expression of the page, with the one object of its
 * settings in place of `$`: the stored value when it is one of `settings.names`, else `settings.base`, else
 * nothing. It never throws: a blocked or missing storage is nothing stored.
 */
export function createChoiceScript(element: string): string {
  return (
    '(function(c){var s=null;try{s=localStorage.getItem(c.key)}catch(e){}' +
    'if(c.names.indexOf(s)===-1)s=c.base;' +
    'if(s)' +
    element +
    '.setAttribute(c.attribute,s)}($))'
  )
}

const BODY = createChoiceScript('document.documentElement')

/**
 * The names the device's preferences pick when it is followed, else undefined: those of `system` (`light` and
 * `dark` for `true`, and for `defaultTheme: 'system'` with no `system`).
 */
export function readSystemNames(
  system: SystemOption | undefined,
  defaultTheme: string | undefined
): SystemNames | undefined {
  if (typeof system === 'object') return system
  return system || defaultTheme === SYSTEM_THEME ? { light: 'light', dark: 'dark' } : undefined
}

/** Whether `names` holds both names of `system`. */
export function hasSystemNames(names: readonly string[], system: SystemNames): boolean {
  return names.includes(system.light) && names.includes(system.dark)
}

/**
 * The stored values a script writes: `names`, and `'system'` where it is a choice that the CSS follows, which
 * is where the device is followed under a named default.
 */
export function readScriptNames(
  names: readonly string[],
  system: SystemNames | undefined,
  defaultTheme: string
): readonly string[] {
  return system && defaultTheme !== SYSTEM_THEME ? [...names, SYSTEM_THEME] : names
}

/** Whether `value` is a theme name. */
function isThemeName(value: unknown): value is string {
  return typeof value === 'string' && THEME_NAME_PATTERN.test(value)
}

/** Whether `value` is a non-empty string. */
function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== ''
}

/**
 * Checks the options that every script of this module shares, and throws a `TypeError` that starts with
 * `label`: a non-empty list of names that fit (none is `system`), an attribute, and a storage key.
 */
export function checkScriptOptions(
  label: string,
  {
    names,
    attribute,
    storageKey,
  }: Required<Pick<ThemeScriptOptions, 'names' | 'attribute' | 'storageKey'>>
): void {
  if (!Array.isArray(names) || names.length === 0 || !names.every(isThemeName)) {
    throw new TypeError(
      `${label}: names must be a non-empty list of names of letters, digits, underscores and hyphens.`
    )
  }
  if (names.includes(SYSTEM_THEME)) {
    throw new TypeError(
      `${label}: "${SYSTEM_THEME}" is the keyword of defaultTheme, not a theme name.`
    )
  }
  if (!THEME_ATTRIBUTE_PATTERN.test(attribute)) {
    throw new TypeError(
      `${label}: attribute must be "data-" and lowercase letters, digits and hyphens.`
    )
  }
  if (!isText(storageKey)) throw new TypeError(`${label}: storageKey must be a non-empty string.`)
}

/**
 * `body` with the one object `settings` in place of its `$`: JSON, with `<` escaped so that no text can
 * close the script element, and the two line separators that older parsers take for a line break inside a
 * string. The object goes in with a replacement function, so a `$` in a name is never a replacement pattern.
 */
export function embedScriptSettings(body: string, settings: object): string {
  const safe = JSON.stringify(settings).replace(
    /[<\p{Zl}\p{Zp}]/gu,
    (character) =>
      String.raw`\u` + (character.codePointAt(0) as number).toString(16).padStart(4, '0')
  )
  return body.replace('$', () => safe)
}

/** Checks the default and the names that following the device needs. */
function checkScriptDefault(
  names: readonly string[],
  defaultTheme: string,
  system: SystemNames | undefined
): void {
  if (defaultTheme !== SYSTEM_THEME && !names.includes(defaultTheme)) {
    throw new TypeError('themeScript: defaultTheme must be one of names, or "system".')
  }
  if (system && !hasSystemNames(names, system)) {
    throw new TypeError(
      'themeScript: system must name two of the names, "light" and "dark" by default.'
    )
  }
}

/**
 * The text of an inline script that puts the name of the theme on `<html>` before the first paint: the stored
 * choice when it is one of `names` (or `'system'` chosen under a named default, which the CSS follows), else
 * the default. For a `'system'` default it writes nothing then, and the CSS follows the system's colour scheme.
 * A page styles the default theme with `:where(:root)` (for `'system'`, with a `prefers-color-scheme` rule for
 * a root with no attribute) and each other theme with `:root[data-theme="<name>"]`. The text holds no
 * `<script>` tag and depends only on the options, so a content security policy can allow it by hash. Throws a
 * `TypeError` for options it cannot embed safely.
 */
export function themeScript(options: ThemeScriptOptions): string {
  const {
    names,
    attribute = DEFAULT_THEME_ATTRIBUTE,
    storageKey = DEFAULT_THEME_STORAGE_KEY,
  } = options
  checkScriptOptions('themeScript', { names, attribute, storageKey })
  const defaultTheme = options.defaultTheme ?? (options.system ? SYSTEM_THEME : names[0])
  const system = readSystemNames(options.system, defaultTheme)
  checkScriptDefault(names, defaultTheme, system)
  return embedScriptSettings(BODY, {
    names: readScriptNames(names, system, defaultTheme),
    base: defaultTheme === SYSTEM_THEME ? null : defaultTheme,
    key: storageKey,
    attribute,
  })
}
