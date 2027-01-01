import { readPageChoices, readRenderChoices } from './choiceListeners'
import { readKnownName, readSwitchAttribute, type ThemeSetSettings } from './themeSet'
import { readScriptOptions, SYSTEM_THEME, type ThemeScriptOptions } from './themeScript'

/**
 * The choices of one request, as plain data: the encoded storage key of each switch (`toChoiceKey`) and the
 * theme name, or `'system'`, that was chosen for it. The providers, `ThemeScript` and `themeAttributes` read
 * those of the render, so that a server renders what the browser will show.
 */
export type ThemeChoices = Readonly<Record<string, string>>

/** The attribute of `<html>` that holds the choices a server rendered the page with, for the browser. */
const RECORD_ATTRIBUTE = 'data-umber-choices'

/** A key as `toChoiceKey` makes it: the characters that are not encoded, and percent escapes. */
const KEY_PATTERN = /^(?:[\w.~-]|%[\dA-F]{2})+$/

/** A theme name, or `system`. Nothing that could end a string, an attribute or a script element. */
const VALUE_PATTERN = /^[\w-]+$/

/**
 * The choices among `entries` of a key and a value that have the form of a theme choice; of a key that is
 * there twice the first counts. Undefined when there is none.
 */
export function readChoiceEntries(
  entries: Iterable<readonly [key: string, value: string]>
): ThemeChoices | undefined {
  const choices = new Map<string, string>()
  for (const [key, value] of entries) {
    if (!choices.has(key) && KEY_PATTERN.test(key) && VALUE_PATTERN.test(value)) {
      choices.set(key, value)
    }
  }
  // Own properties, so a key such as `__proto__` changes no prototype.
  return choices.size === 0 ? undefined : Object.fromEntries(choices)
}

/** `key=name` for each choice, separated by spaces: neither holds a space or a `=`. */
const writeRecord = (choices: ThemeChoices): string =>
  Object.entries(choices)
    .map(([key, name]) => `${key}=${name}`)
    .join(' ')

/** The choices that `root`, the `<html>` element of a page, was sent with (`themeAttributes`); else undefined. */
export function readRecordedChoices(root: {
  getAttribute(name: string): string | null
}): ThemeChoices | undefined {
  const record = root.getAttribute(RECORD_ATTRIBUTE) ?? ''
  return readChoiceEntries(record.split(' ').map((pair) => pair.split('=') as [string, string]))
}

/**
 * The key of `storageKey` in `ThemeChoices`: `encodeURIComponent`, and also `! ' ( ) *`, so that it holds only
 * characters that a cookie name takes.
 */
export function toChoiceKey(storageKey: string): string {
  return encodeURIComponent(storageKey).replace(
    /[!'()*]/g,
    (character) => `%${(character.codePointAt(0) as number).toString(16).toUpperCase()}`
  )
}

/**
 * The choice that `choices` holds for the switch of `set`, checked against its names: one of them, or
 * `'system'` for a set that follows the device; else undefined. The choices are input of a request: any
 * other value is ignored.
 */
export function readGivenChoice(
  set: Pick<ThemeSetSettings, 'names' | 'storageKey' | 'system'>,
  choices: ThemeChoices | undefined
): string | undefined {
  const value = choices?.[toChoiceKey(set.storageKey)]
  if (value === SYSTEM_THEME) return set.system && value
  return readKnownName(set, value)
}

/**
 * The attributes of `<html>` for a server that renders with the theme cookies of the request: the chosen
 * name, else the default of `options` (which `themeScript` takes), and none under a `'system'` default with no
 * name chosen, which the CSS follows. Spread them on `<html>`. Throws a `TypeError` for options that
 * `themeScript` refuses.
 *
 * The choices are those of the render: inside `withThemeCookies`, or under Next.js after `readThemeChoices`.
 * With none it gives the default. Where a plugin of `configure` gives them (`themeCookie()`), they are among
 * the attributes too (`data-umber-choices`), so that the browser hydrates with what the server rendered with.
 */
export function themeAttributes(options: ThemeScriptOptions): Record<string, string> {
  const set = readScriptOptions('themeAttributes', options)
  const value = readSwitchAttribute(set, readGivenChoice(set, readPageChoices()))
  const attributes: Record<string, string> = value === undefined ? {} : { [set.attribute]: value }
  const rendered = readRenderChoices()
  const given = rendered && readChoiceEntries(Object.entries(rendered))
  if (given !== undefined) attributes[RECORD_ATTRIBUTE] = writeRecord(given)
  return attributes
}
