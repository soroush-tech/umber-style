import type { ThemeChoices } from '@umber-style/server/cookie'

export type { CachePlugin, ThemeChoices } from '@umber-style/server/cookie'
export { themeCookie } from './themeCookie'

/**
 * The theme choices of the request, as the cookies of `themeCookie` hold them: give them as `choices` to
 * `ThemeScript` and `themeAttributes`. Only a server component has a request to read: this is the
 * build that everything else loads, and here it throws an `Error` that says so.
 */
export function readThemeChoices(): Promise<ThemeChoices> {
  throw new Error(
    '@umber-style/next/cookie: readThemeChoices() reads the cookies of a request, so call it in a server component and put a StyleRegistry below it, which gives the choices to the providers.'
  )
}
