// readme start
import { configure, Direction, styled } from '@umber-style/vue'
import { dir, rtl } from '@umber-style/rtl'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

configure({ prefix: 'app', plugins: [rtl()] })

const Item = styled('li', { name: 'Item' })({
  marginLeft: 8,
  textAlign: 'left',
  marginTop: dir({ ltr: 2, rtl: 4 }),
})

const app = createSSRApp({
  render: () =>
    h('ul', [h(Item, () => 'One'), h(Direction, { dir: 'ltr' }, () => h(Item, () => 'Two'))]),
})
const html = await renderToString(app)
// readme end

it('gives both items the one class that holds both directions', () => {
  const classes = [...html.matchAll(/<li class="([^"]+)"/g)].map((match) => match[1])
  expect(classes).toHaveLength(2)
  expect(classes[0]).toBe(classes[1])
  expect(html).toContain('<div dir="ltr"')
})
