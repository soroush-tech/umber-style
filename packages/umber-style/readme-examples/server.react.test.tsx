// readme start
import createCache from '@umber-style/cache'
import { CacheProvider, createStyle } from '@umber-style/react'
import createInstance from '@umber-style/server/create-instance'
import { renderToString } from 'react-dom/server'

const theme = { palette: { primary: '#0000ff' } }
const cache = createCache({ key: 'shop' })
const { styled, ThemeProvider } = createStyle(theme, { cache })

const Title = styled('h1', { name: 'Title' })(({ theme: view }) => ({
  color: view.palette.primary,
}))

const markup = renderToString(
  <CacheProvider value={cache}>
    <ThemeProvider theme={theme}>
      <Title>Hello</Title>
    </ThemeProvider>
  </CacheProvider>
)

// Put the style tags right after <head>; the rules are those of the classes the markup uses.
const page = createInstance(cache).renderStylesToString(
  `<!DOCTYPE html><html><head><title>Shop</title></head><body>${markup}</body></html>`
)
// readme end

it('puts the style tags of the page into its head', () => {
  expect(page).toContain('<head><style data-umber="shop-global')
  expect(page).toContain('<style data-umber="shop shop-title-root-')
})
