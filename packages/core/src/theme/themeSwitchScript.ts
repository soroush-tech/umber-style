import {
  checkScriptOptions,
  DEFAULT_THEME_ATTRIBUTE,
  DEFAULT_THEME_STORAGE_KEY,
  embedScriptSettings,
  type ThemeScriptOptions,
} from './themeScript'

/** What `themeSwitchScript` is given: the names, attribute and storage key of one switch. */
export type ThemeSwitchScriptOptions = Pick<ThemeScriptOptions, 'names'> &
  Partial<Pick<ThemeScriptOptions, 'attribute' | 'storageKey'>>

// The script, with the one object of its settings in place of `$`. It sets the attribute only when a known
// name is stored, on the element that holds the script (the script is its first child), and never throws.
const BODY =
  '(function(c){try{var s=localStorage.getItem(c.key);' +
  'if(c.names.indexOf(s)>=0)document.currentScript.parentElement.setAttribute(c.attribute,s)' +
  '}catch(e){}}($))'

/**
 * The text of an inline script for the element of a nested provider that has its own switch. Put as the
 * first child of that element, it sets the attribute to the stored choice when that is one of `names`
 * (and does nothing when nothing, or something unknown, is stored), before the first paint of the element.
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
  return embedScriptSettings(BODY, { names, key: storageKey, attribute })
}
