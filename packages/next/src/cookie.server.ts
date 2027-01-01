import { setPageChoiceSource } from '@umber-style/core/internal'
import { readThemeChoices as readCookieHeader, type ThemeChoices } from '@umber-style/server/cookie'
import { cookies } from 'next/headers'
import { readRequestRecord } from './requestRecord.server'

export type { CachePlugin, ThemeChoices } from '@umber-style/server/cookie'
export { themeCookie } from './themeCookie'

/**
 * Reads the theme choices of the request, as the cookies of `themeCookie` hold them, and returns them.
 * `ThemeScript` and `themeAttributes` that render after this call, in a server component of the same request,
 * use them, and a `StyleRegistry` that renders after it gives them to the providers. It reads `cookies` of
 * `next/headers`, so the route that calls it is rendered for each request.
 */
export async function readThemeChoices(): Promise<ThemeChoices> {
  const store = await cookies()
  // The cookies as a `Cookie` header again, for the one reader of it. Next.js has decoded the values, and
  // `toString` encodes them, so a `;` in a value starts no other pair. It leaves the names as they were sent.
  const choices = readCookieHeader(store.toString())
  readRequestRecord().choices = choices
  // For `themeAttributes` and `themeScript` of this request; a request that read none has none here either.
  setPageChoiceSource(() => readRequestRecord().choices)
  return choices
}
