import type { ThemeChoices } from '@umber-style/server/cookie'

export { themeCookie, type CachePlugin, type ThemeChoices } from '@umber-style/server/cookie'

/**
 * The theme choices of the request, as the cookies of `themeCookie` hold them: give them as `choices` to the
 * providers, `ThemeScript` or `themeAttributes`. Only a server component has a request to read: this is the
 * build that everything else loads, and here it throws an `Error` that says so.
 */
export function readThemeChoices(): Promise<ThemeChoices> {
  throw new Error(
    '@umber-style/next/cookie: readThemeChoices() reads the cookies of a request, so call it in a server component and give the choices to the client component as a prop.'
  )
}
