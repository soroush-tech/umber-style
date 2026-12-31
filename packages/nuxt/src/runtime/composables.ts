import type { ThemeChoices } from '@umber-style/core'
import { readThemeChoices } from '@umber-style/server/cookie'
import { useRequestHeaders, useState } from 'nuxt/app'

/**
 * The theme choices of the request, from its theme cookies: what the providers of the page start from, which
 * the module gives them. The server
 * reads them and the browser gets them in the payload, so both render the same names. A prerendered page has
 * none. Call it in the set-up of a component or of a plugin.
 */
export function useThemeChoices(): ThemeChoices {
  return useState<ThemeChoices>('umber:theme-choices', () =>
    import.meta.server ? readThemeChoices(useRequestHeaders(['cookie']).cookie) : {}
  ).value
}
