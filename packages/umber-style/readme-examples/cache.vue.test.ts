// readme start
import createCache from '@umber-style/cache'
import { CacheProvider, createStyle } from '@umber-style/vue'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const theme = { palette: { primary: '#0000ff' } }
const cache = createCache({ key: 'soroush' })
const { styled, ThemeProvider } = createStyle(theme)

const Box = styled('p', { name: 'Box' })(({ theme: view }) => ({ color: view.palette.primary }))

const app = createSSRApp({
  render: () => h(CacheProvider, { value: cache }, () => h(ThemeProvider, { theme }, () => h(Box))),
})
const html = await renderToString(app)
const classes = Object.keys(cache.inserted)
// readme end

it('writes the rules of the subtree to the cache it was given', () => {
  expect(html).toContain('class="soroush-box-root-')
  expect(classes.some((name) => name.startsWith('soroush-box-root-'))).toBe(true)
})
