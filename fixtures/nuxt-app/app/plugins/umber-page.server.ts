import { extractPageStyles } from '@umber-style/core'
import { leaveOut } from '@umber-style/vite-vue/runtime'
import { getEngine } from '@umber-style/vue'
import { defineNuxtPlugin, useRequestEvent } from 'nuxt/app'
import { files, styles } from 'virtual:left-out'

// Once for the server: the static styles of the CSS files that every page links stay out of the HTML.
leaveOut(styles, files)

export default defineNuxtPlugin({
  name: 'umber:page',
  dependsOn: ['umber:setup'],
  setup(nuxtApp) {
    const nonce = useRequestEvent()?.context.nonce as string | undefined
    // After the app has rendered, before Nuxt writes the head. A server island runs the same hook.
    nuxtApp.hook('app:rendered', ({ ssrContext, renderResult }) => {
      // A streamed page has no markup here: its head was sent before the app rendered.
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
            // After the CSS files of the build, which Nuxt pushes after this hook: a base of a file must
            // not win over a class made from props.
            tagPriority: 'low',
          },
        ],
      })
    })
  },
})
