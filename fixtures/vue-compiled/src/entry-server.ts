import './setup'
import { extractPageStyles } from '@umber-style/core'
import { getEngine } from '@umber-style/vue'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import App from './App.vue'

// For `prerender.mjs`: the bundle of the server has its own copy of the run time.
export { leaveOut } from '@umber-style/vite-vue/runtime'

/**
 * `template`, the built HTML file, with the app and the style element of its CSS in it. Vite put the links of
 * the CSS files at the end of the head, and the style element goes after them: the other way round, a base in
 * a file would win over a class made from props.
 */
export async function fillPage(template: string): Promise<string> {
  const context = {}
  const html = await renderToString(createSSRApp(App), context)
  const { tag } = extractPageStyles(getEngine().cache, html, { context })
  return template.replace('</head>', () => `${tag}</head>`).replace('<!--app-->', () => html)
}
