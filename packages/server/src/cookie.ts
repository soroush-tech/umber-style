import type { CachePlugin, ThemeChoices } from '@umber-style/core'
import { toChoiceKey } from '@umber-style/core/internal'

export type { CachePlugin, ThemeChoices } from '@umber-style/core'

/** What the name of a cookie of a theme choice starts with, before the key of its switch. */
const PREFIX = 'umber.'

/** A key as `toChoiceKey` makes it: the characters that are not encoded, and percent escapes. */
const KEY_PATTERN = /^(?:[\w.~-]|%[\dA-F]{2})+$/

/** A theme name, or `system`. Nothing that could end a string or a script element. */
const VALUE_PATTERN = /^[\w-]+$/

/** How long a browser keeps the cookie, in seconds: a year. */
const MAX_AGE = 31_536_000

/**
 * The theme choices that the `Cookie` header of a request holds, as `themeCookie` wrote them: give them as
 * `choices` to the providers, `ThemeScript` or `themeAttributes`. The header is input of a request: a cookie
 * of another name, or with a key or a value that `themeCookie` does not write, is left out. Of a name that
 * is there twice the first counts.
 */
export function readThemeChoices(cookieHeader: string | undefined | null): ThemeChoices {
  const choices = new Map<string, string>()
  for (const pair of (cookieHeader ?? '').split(';')) {
    const at = pair.indexOf('=')
    if (at < 0) continue
    const name = pair.slice(0, at).trim()
    if (!name.startsWith(PREFIX)) continue
    const key = name.slice(PREFIX.length)
    const value = pair.slice(at + 1).trim()
    if (!choices.has(key) && KEY_PATTERN.test(key) && VALUE_PATTERN.test(value)) {
      choices.set(key, value)
    }
  }
  // Own properties, so a key such as `__proto__` changes no prototype.
  return Object.fromEntries(choices)
}

/** Writes the cookie of the switch of `storageKey` when it does not hold `name`; with no name it expires it. */
function writeCookie(storageKey: string, name: string | undefined): void {
  const key = toChoiceKey(storageKey)
  if (readThemeChoices(document.cookie)[key] === name) return
  const maxAge = name === undefined ? 0 : MAX_AGE
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${PREFIX}${key}=${name ?? ''}; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

/**
 * The plugin of `configure({ plugins: [themeCookie()] })`: keeps the choice of each theme switch in a cookie
 * too, so that a server can read it (`readThemeChoices`) and render the chosen theme. Give it to
 * `configure` in the module that the server and the browser share; on a server it does nothing.
 */
export function themeCookie(): CachePlugin {
  return {
    name: 'theme-cookie',
    declaration: () => undefined,
    takeThemeChoice(storageKey, name) {
      if (typeof document === 'undefined') return
      try {
        writeCookie(storageKey, name)
      } catch {
        // A document that takes no cookie (a sandboxed frame): the choice stays in localStorage.
      }
    },
  }
}
