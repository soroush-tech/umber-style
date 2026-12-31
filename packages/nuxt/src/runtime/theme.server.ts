import { themeScript as options } from '#build/umber-options.mjs'
import { themeAttributes, themeScript } from '@umber-style/core'
import { defineNuxtPlugin, useHead, useRequestEvent } from 'nuxt/app'
import { useThemeChoices } from './composables'

// Server only: an entry that the head of the browser holds too would write the attribute of <html> again, over
// the stored choice that the theme script put there. Not for a server island, whose head the browser adds to
// the page.
export default defineNuxtPlugin({
  name: 'umber:theme',
  env: { islands: false },
  setup() {
    const nonce = useRequestEvent()?.context.nonce as string | undefined
    const settings = { ...options, choices: useThemeChoices() }
    useHead({
      htmlAttrs: themeAttributes(settings),
      script: [{ innerHTML: themeScript(settings), nonce, tagPriority: 'critical' }],
    })
  },
})
