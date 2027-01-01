import { hasChoiceReader } from '@umber-style/core/internal'
import type { ThemeChoices } from '@umber-style/core'
import { readThemeChoices } from '@umber-style/server/cookie'
import { setChoiceSource } from '@umber-style/server/internal'
import { defineNuxtPlugin, tryUseNuxtApp, useRequestHeaders, useState } from 'nuxt/app'

/** The app of one request, or of the browser, with the choices it renders with. */
type AppWithChoices = { $umberChoices?: ThemeChoices }

// Gives `themeCookie` the choices that the payload holds: what the server read of the request, which the
// browser hydrates with. A prerendered page has none. With no plugin that asks for them nothing is read, and
// the payload holds none.
export default defineNuxtPlugin({
  name: 'umber:choices',
  dependsOn: ['umber:setup'],
  setup(nuxtApp) {
    if (!hasChoiceReader()) return
    const app = nuxtApp as AppWithChoices
    app.$umberChoices = useState<ThemeChoices>('umber:theme-choices', () =>
      import.meta.server ? readThemeChoices(useRequestHeaders(['cookie']).cookie) : {}
    ).value
    // The app is that of the component that asks, so requests at the same time each get their own.
    setChoiceSource(() => (tryUseNuxtApp() as AppWithChoices | null)?.$umberChoices)
  },
})
