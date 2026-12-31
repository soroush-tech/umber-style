import { readThemeChoices } from '@umber-style/next/cookie'
import { CookieThemes } from '../../cookie-themes'

// The four cases of theme switching, rendered with the theme choices of the request (#330).
export default async function OtherThemesCookiePage() {
  return <CookieThemes choices={await readThemeChoices()} other="/themes-cookie" />
}
