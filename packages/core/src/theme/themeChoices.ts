import { readKnownName, readSwitchAttribute, type ThemeSetSettings } from './themeSet'
import { readScriptOptions, SYSTEM_THEME, type ThemeScriptOptions } from './themeScript'

/**
 * The choices of one request, as plain data: the encoded storage key of each switch (`toChoiceKey`) and the
 * theme name, or `'system'`, that was chosen for it. A provider, `ThemeScript` and `themeAttributes` take
 * them, so that a server renders what the browser will show.
 */
export type ThemeChoices = Readonly<Record<string, string>>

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
 * The attributes of `<html>` for a server that knows the choices of the request: the chosen name, else the
 * default of `options` (which `themeScript` takes), and none under a `'system'` default with no name chosen,
 * which the CSS follows. Spread them on `<html>`. Throws a `TypeError` for options that `themeScript` refuses.
 */
export function themeAttributes({
  choices,
  ...options
}: ThemeScriptOptions & { readonly choices?: ThemeChoices }): Record<string, string> {
  const set = readScriptOptions('themeAttributes', options)
  const value = readSwitchAttribute(set, readGivenChoice(set, choices))
  return value === undefined ? {} : { [set.attribute]: value }
}
