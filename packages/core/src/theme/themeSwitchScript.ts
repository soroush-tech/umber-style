import {
  checkScriptOptions,
  createChoiceScript,
  DEFAULT_THEME_ATTRIBUTE,
  DEFAULT_THEME_STORAGE_KEY,
  embedScriptSettings,
  readScriptNames,
  readSystemNames,
  SYSTEM_THEME,
  type ThemeScriptOptions,
} from './themeScript'
import type { ThemeChoices } from './themeChoices'

/**
 * What `themeSwitchScript` is given: the names, attribute, storage key, default and system choice of one switch,
 * and the choices that the server of the page was given.
 */
export type ThemeSwitchScriptOptions = Pick<ThemeScriptOptions, 'names'> &
  Partial<Pick<ThemeScriptOptions, 'attribute' | 'storageKey' | 'system' | 'defaultTheme'>> & {
    readonly choices?: ThemeChoices
  }

// The script of `themeScript`, on the element that holds it (the script is its first child).
const BODY = createChoiceScript('document.currentScript.parentElement')
const CORRECTING_BODY = createChoiceScript('document.currentScript.parentElement', true)

/**
 * The text of an inline script for the element of a nested provider that has its own switch. Put as the
 * first child of that element, it sets the attribute to the stored choice when that is one of `names`, or
 * `'system'` under a named default (and does nothing when nothing, or something unknown, is stored), before
 * the first paint of the element.
 * Like `themeScript` the text holds no `<script>` tag, depends only on the options (so a policy can allow
 * it by hash) and embeds them safely. Throws a `TypeError` for options it cannot embed.
 *
 * With `choices` (the server rendered the element with the choice of the request) it corrects the element
 * when nothing valid is stored, as `themeScript` does: the default, or no attribute under a `'system'` default.
 */
export function themeSwitchScript(options: ThemeSwitchScriptOptions): string {
  const {
    names,
    attribute = DEFAULT_THEME_ATTRIBUTE,
    storageKey = DEFAULT_THEME_STORAGE_KEY,
  } = options
  checkScriptOptions('themeSwitchScript', { names, attribute, storageKey })
  const { defaultTheme = '' } = options
  const system = readSystemNames(options.system, defaultTheme)
  const isCorrecting = options.choices !== undefined
  // No base without choices: the element of a provider holds its default in its markup.
  return embedScriptSettings(isCorrecting ? CORRECTING_BODY : BODY, {
    names: readScriptNames(names, system, defaultTheme),
    ...(isCorrecting && { base: defaultTheme === SYSTEM_THEME ? null : defaultTheme }),
    key: storageKey,
    attribute,
  })
}
