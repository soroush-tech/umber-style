import {
  checkScriptOptions,
  createChoiceScript,
  DEFAULT_THEME_ATTRIBUTE,
  DEFAULT_THEME_STORAGE_KEY,
  embedScriptSettings,
  readScriptNames,
  readSystemNames,
  type ThemeScriptOptions,
} from './themeScript'

/** What `themeSwitchScript` is given: the names, attribute, storage key, default and system choice of one switch. */
export type ThemeSwitchScriptOptions = Pick<ThemeScriptOptions, 'names'> &
  Partial<Pick<ThemeScriptOptions, 'attribute' | 'storageKey' | 'system' | 'defaultTheme'>>

// The script of `themeScript`, on the element that holds it (the script is its first child).
const BODY = createChoiceScript('document.currentScript.parentElement')

/**
 * The text of an inline script for the element of a nested provider that has its own switch. Put as the
 * first child of that element, it sets the attribute to the stored choice when that is one of `names`, or
 * `'system'` under a named default (and does nothing when nothing, or something unknown, is stored), before
 * the first paint of the element.
 * Like `themeScript` the text holds no `<script>` tag, depends only on the options (so a policy can allow
 * it by hash) and embeds them safely. Throws a `TypeError` for options it cannot embed.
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
  // No base: the element of a provider holds its default in its markup.
  return embedScriptSettings(BODY, {
    names: readScriptNames(names, system, defaultTheme),
    key: storageKey,
    attribute,
  })
}
