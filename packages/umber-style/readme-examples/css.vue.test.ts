// readme start
import { css } from '@umber-style/css'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const card = css({ padding: 8, '&:hover': { opacity: 0.9 } })

const app = createSSRApp({ render: () => h('section', { class: card }, 'Hello') })
const html = await renderToString(app)
// readme end

it('puts the class name on the element', () => {
  expect(html).toBe(`<section class="${card}">Hello</section>`)
})
