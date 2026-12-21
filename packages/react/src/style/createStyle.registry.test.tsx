// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { createRegistryStore, getRegistryContext, markRegistryRendered } from '../server'
import { createStyle } from './createStyle'

// The client build in a server render under the registry of a request, which `StyleRegistry` of
// `@umber-style/next` provides: no style element is in place, and the texts are the registry's.

const theme = { palette: { primary: '#0000ff' } }

describe('createStyle under a registry', () => {
  it('sends no style element for a class or for global rules, and hands their texts to the registry', () => {
    expect(typeof document).toBe('undefined')
    const { styled, ThemeProvider, Global } = createStyle(theme, { prefix: 'rgs' })
    const Box = styled('div', { name: 'Box' })(({ theme: view }) => ({
      color: view.palette.primary,
    }))
    markRegistryRendered()
    const store = createRegistryStore()
    const Registry = getRegistryContext().Provider
    const html = renderToString(
      <Registry value={store}>
        <ThemeProvider theme={theme}>
          <Global styles={{ body: { margin: 0 } }} />
          <Box>one</Box>
        </ThemeProvider>
      </Registry>
    )
    expect(html).not.toContain('<style')
    const texts = store.pending.map(({ text }) => text).join('')
    expect(texts).toContain('margin:0')
    expect(texts).toMatch(/\.rgs-box-root-\w+\{color:var\(--rgs-palette-primary\);\}/)
  })

  it('renders no root marker for the provider where the style sends no style elements either', () => {
    const { styled, ThemeProvider } = createStyle(theme, {
      prefix: 'rgc',
      hasServerStyleElements: false,
    })
    const Box = styled('div', { name: 'Box' })(({ theme: view }) => ({
      color: view.palette.primary,
    }))
    markRegistryRendered()
    const Registry = getRegistryContext().Provider
    const html = renderToString(
      <Registry value={createRegistryStore()}>
        <ThemeProvider theme={theme}>
          <Box>one</Box>
        </ThemeProvider>
      </Registry>
    )
    expect(html).not.toContain('<meta')
  })
})
