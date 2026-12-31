import type { CachePlugin, ThemeChoices } from '@umber-style/core'
import { readChoiceEntries, readRecordedChoices, toChoiceKey } from '@umber-style/core/internal'
import { readChoiceSource } from './choiceSource'

export type { CachePlugin, ThemeChoices } from '@umber-style/core'

/** What the name of a cookie of a theme choice starts with, before the key of its switch. */
const PREFIX = 'umber.'

/** How long a browser keeps the cookie, in seconds: a year. */
const MAX_AGE = 31_536_000

/**
 * The theme choices that the `Cookie` header of a request holds, as `themeCookie` wrote them: give them as
 * `choices` to the providers, `ThemeScript` or `themeAttributes`. The header is input of a request: a cookie
 * of another name, or with a key or a value that `themeCookie` does not write, is left out. Of a name that
 * is there twice the first counts.
 */
export function readThemeChoices(cookieHeader: string | undefined | null): ThemeChoices {
  const entries: [string, string][] = []
  for (const pair of (cookieHeader ?? '').split(';')) {
    const at = pair.indexOf('=')
    if (at < 0) continue
    const name = pair.slice(0, at).trim()
    if (name.startsWith(PREFIX))
      entries.push([name.slice(PREFIX.length), pair.slice(at + 1).trim()])
  }
  return readChoiceEntries(entries) ?? {}
}

/** The choices of the page being rendered: of the source that was set, else what `<html>` was sent with. */
function readPageChoices(): ThemeChoices | undefined {
  const choices =
    readChoiceSource()?.() ??
    (typeof document === 'undefined' ? undefined : readRecordedChoices(document.documentElement))
  // None at all is what `<html>` records none for: the server and the browser answer alike.
  return choices && Object.keys(choices).length > 0 ? choices : undefined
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
 * too, so that a server can render the chosen theme, and gives the providers the choices of the page: on a
 * server those of `withThemeCookies` (`@umber-style/server/request`), in a browser those `themeAttributes`
 * put on `<html>`. Give it to `configure` in the module that the server and the browser share.
 */
export function themeCookie(): CachePlugin {
  return {
    name: 'theme-cookie',
    declaration: () => undefined,
    readThemeChoices: readPageChoices,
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
