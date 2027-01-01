import { extractPageStyles } from '@umber-style/core'
import { getEngine } from '@umber-style/vue'
import { defineNuxtPlugin, useRequestEvent } from 'nuxt/app'

/** Puts the styles of each page, and of each server island, in its head. */
export default defineNuxtPlugin({
  name: 'umber:page',
  dependsOn: ['umber:setup'],
  setup(nuxtApp) {
    const nonce = useRequestEvent()?.context.nonce as string | undefined
    // After the app has rendered, before Nuxt writes the head.
    nuxtApp.hook('app:rendered', ({ ssrContext, renderResult }) => {
      // With no markup there is no page: a redirect, or a render that was skipped.
      const html = renderResult?.html
      if (!ssrContext || html === undefined) return
      const { cache } = getEngine()
      // What a Teleport rendered is not in the markup of the app.
      const teleports = Object.values(ssrContext.teleports ?? {}).join('')
      // `ssrContext` is the context that `renderToString` ran with: it holds the root theme of this page.
      const { css, options } = extractPageStyles(cache, html + teleports, { context: ssrContext })
      ssrContext.head.push({
        style: [
          {
            innerHTML: css,
            'data-style': cache.prefix,
            'data-options': options,
            nonce,
            // After the CSS files of the build, which Nuxt pushes after this hook: a base of a file must not
            // win over a class made from props.
            tagPriority: 'low',
          },
        ],
      })
    })
  },
})
