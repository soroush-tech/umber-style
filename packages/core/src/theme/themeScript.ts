/** What `themeScript` is given. */
export interface ThemeScriptOptions {
  /** Every theme name the page can show. A stored choice is accepted only when it is one of these. */
  readonly names: readonly string[]
  /** The name used when nothing valid is stored: one of `names`, or `'system'` to follow the system's colour scheme. */
  readonly defaultTheme: string
  /** The attribute of `<html>` that gets the name. Default `data-theme`. Must be `data-` and lowercase letters, digits and hyphens. */
  readonly attribute?: string
  /** The `localStorage` key that holds the stored choice. Default `umber-theme`. */
  readonly storageKey?: string
  /** The names that `'system'` picks, for a light and for a dark preference. Default `light` and `dark`; both must be in `names`. Used only with `defaultTheme: 'system'`. */
  readonly system?: { readonly light: string; readonly dark: string }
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

// The script, with the one object of its settings in place of `$`. It sets the attribute in every case, even
// when nothing is stored, and never throws: a blocked storage or a missing `matchMedia` leaves the default.
const BODY =
  '(function(c){var t=null;' +
  'try{var s=localStorage.getItem(c.key);if(c.names.indexOf(s)>=0)t=s}catch(e){}' +
  "if(t===null){t=c.base;if(t===null){t=c.light;try{if(matchMedia('(prefers-color-scheme: dark)').matches)t=c.dark}catch(e){}}}" +
  'document.documentElement.setAttribute(c.attribute,t)}($))'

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

/**
 * The text of an inline script that puts the name of the theme on `<html>` before the first paint: the stored
 * choice when it is one of `names`, else the default, else (for `'system'`) the one that the system's colour
 * scheme picks. The attribute is always set, so a page styles the default theme with `:where(:root)` and each
 * other theme with `:root[data-theme="<name>"]`. The text holds no `<script>` tag and depends only on the
 * options, so a content security policy can allow it by hash. Throws a `TypeError` for options it cannot
 * embed safely.
 */
export function themeScript(options: ThemeScriptOptions): string {
  const {
    names,
    defaultTheme,
    attribute = DEFAULT_THEME_ATTRIBUTE,
    storageKey = DEFAULT_THEME_STORAGE_KEY,
  } = options
  const { light, dark } = options.system ?? { light: 'light', dark: 'dark' }
  checkScriptOptions('themeScript', { names, attribute, storageKey })
  const isSystem = defaultTheme === SYSTEM_THEME
  if (!isSystem && !names.includes(defaultTheme)) {
    throw new TypeError('themeScript: defaultTheme must be one of names, or "system".')
  }
  if (isSystem && !(names.includes(light) && names.includes(dark))) {
    throw new TypeError(
      'themeScript: system must name two of the names, "light" and "dark" by default.'
    )
  }
  return embedScriptSettings(BODY, {
    names,
    base: isSystem ? null : defaultTheme,
    light,
    dark,
    key: storageKey,
    attribute,
  })
}
