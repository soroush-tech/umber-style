import { getEngine } from '@umber-style/vue'
import { defineNuxtPlugin, injectHead, useRequestEvent } from 'nuxt/app'

// The head of a server island comes from a request of its own, which has no nonce of the page. The page knows
// it, on the server and in the browser (from the style element of the server): each style element of the
// engine that has none gets it.
export default defineNuxtPlugin({
  name: 'umber:nonce',
  dependsOn: ['umber:setup'],
  setup(nuxtApp) {
    const { prefix } = getEngine().cache
    const nonce = import.meta.server
      ? (useRequestEvent()?.context.nonce as string | undefined)
      : document.querySelector<HTMLStyleElement>(`style[data-style="${prefix}"]`)?.nonce
    if (!nonce) return
    injectHead(nuxtApp).use({
      key: 'umber:nonce',
      hooks: {
        'tags:resolve': ({ tags }) => {
          for (const tag of tags) {
            if (tag.tag === 'style' && tag.props['data-style'] === prefix) tag.props.nonce ??= nonce
          }
        },
      },
    })
  },
})
