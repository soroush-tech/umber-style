// readme start
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createStyle } from 'vue-umber'

const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8, 16] }
const { styled, ThemeProvider } = createStyle(theme, { prefix: 'umber' })

const Card = styled('div', { name: 'Card' })(({ theme }) => ({
  color: theme.palette.primary,
  padding: theme.space[2],
}))

const app = createSSRApp({
  render: () => h(ThemeProvider, { theme }, () => h(Card, null, () => 'Hello')),
})
const html = await renderToString(app)
// readme end

it('renders the card with the class of its style', () => {
  expect(html).toMatch(/<div class="umber-card-root-[^"]+">Hello<\/div>/)
})
