// readme start
import createCache from '@umber-style/cache'
import { CacheProvider, createStyle } from '@umber-style/react'
import { renderToString } from 'react-dom/server'

const theme = { palette: { primary: '#0000ff' } }
const cache = createCache({ key: 'soroush' })
const { styled, ThemeProvider } = createStyle(theme)

const Box = styled('p', { name: 'Box' })(({ theme: view }) => ({ color: view.palette.primary }))

const html = renderToString(
  <CacheProvider value={cache}>
    <ThemeProvider theme={theme}>
      <Box />
    </ThemeProvider>
  </CacheProvider>
)
// Everything the subtree writes goes to this cache: its classes are the ones it has inserted.
const classes = Object.keys(cache.inserted)
// readme end

it('writes the rules of the subtree to the cache it was given', () => {
  expect(cache.key).toBe('soroush')
  expect(html).toContain('class="soroush-box-root-')
  expect(classes.some((name) => name.startsWith('soroush-box-root-'))).toBe(true)
})
