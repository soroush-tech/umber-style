import { themeCookie as keepInCookie, type CachePlugin } from '@umber-style/server/cookie'

/**
 * The plugin of `configure({ plugins: [themeCookie()] })`: keeps the choice of each theme switch in a cookie
 * too, so that a server component can read it (`readThemeChoices`). It is that of `@umber-style/server/cookie`
 * without `readThemeChoices`: under Next.js the providers get the choices from `StyleRegistry`.
 */
export function themeCookie(): CachePlugin {
  const { readThemeChoices: _, ...plugin } = keepInCookie()
  return plugin
}
