import { themeScript as options } from '#build/umber-options.mjs'
import { themeAttributes, themeScript } from '@umber-style/core'
import { defineNuxtPlugin, useHead, useRequestEvent } from 'nuxt/app'

// Server only: an entry that the head of the browser holds too would write the attribute of <html> again, over
// the stored choice that the theme script put there. Not for a server island, whose head the browser adds to
// the page.
export default defineNuxtPlugin({
  name: 'umber:theme',
  // `themeAttributes` and `themeScript` read the choices that it gives.
  dependsOn: ['umber:choices'],
  env: { islands: false },
  setup() {
    const nonce = useRequestEvent()?.context.nonce as string | undefined
    useHead({
      htmlAttrs: themeAttributes(options),
      script: [{ innerHTML: themeScript(options), nonce, tagPriority: 'critical' }],
    })
  },
})
