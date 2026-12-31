import { readThemeChoices as readCookieHeader, type ThemeChoices } from '@umber-style/server/cookie'
import { cookies } from 'next/headers'

export { themeCookie, type CachePlugin, type ThemeChoices } from '@umber-style/server/cookie'

/**
 * The theme choices of the request, as the cookies of `themeCookie` hold them: give them as `choices` to the
 * providers, `ThemeScript` or `themeAttributes`. It reads `cookies` of `next/headers`, so the route that
 * calls it is rendered for each request.
 */
export async function readThemeChoices(): Promise<ThemeChoices> {
  const store = await cookies()
  // The cookies as a `Cookie` header again, for the one reader of it. Next.js has decoded the values, and
  // `toString` encodes them, so a `;` in a value starts no other pair. It leaves the names as they were sent.
  return readCookieHeader(store.toString())
}
