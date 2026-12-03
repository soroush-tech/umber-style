// readme start
import isPropValid from '@umber-style/is-prop-valid/vue'
import { createStyle } from '@umber-style/vue'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const theme = { palette: { primary: '#1b5fd1', text: '#1a1a1a' } }
const { styled } = createStyle(theme, { prefix: 'umber' })

// `tone` styles the box and stays off the element.
const Box = styled('div', { shouldForwardProp: isPropValid })(({ theme, tone }) => ({
  color: tone === 'primary' ? theme.palette.primary : theme.palette.text,
}))

const app = createSSRApp({
  render: () => h(Box, { tone: 'primary', tabindex: 0, onClick: () => {} }),
})
const html = await renderToString(app)
// readme end

it('keeps the attribute that only the style reads off the element', () => {
  expect(isPropValid('tabindex')).toBe(true)
  expect(isPropValid('tone')).toBe(false)
  expect(html).toMatch(/^<div tabindex="0" class="umber-[^"]+"><\/div>$/)
})
