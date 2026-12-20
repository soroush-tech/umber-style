// @vitest-environment node
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { extractPageStyles } from '@umber-style/core'
import { createStyle } from './createStyle'

describe('the Vue example of docs/server-rendering.md', () => {
  it('extracts the CSS of a page with the context of its render', async () => {
    const theme = { palette: { primary: '#1b5fd1', onPrimary: '#ffffff' }, space: [0, 4, 8, 16] }
    const { styled, ThemeProvider, cache } = createStyle(theme, { prefix: 'umber' })

    const Button = styled('button', { name: 'Button' })(({ theme }) => ({
      backgroundColor: theme.palette.primary,
      color: theme.palette.onPrimary,
    }))

    const app = createSSRApp({
      render: () => h(ThemeProvider, { theme }, () => h(Button, null, () => 'Save')),
    })

    // The context of this render: the provider records its root in it.
    const context = {}
    const html = await renderToString(app, context)
    const styleTag = extractPageStyles(cache, html, { context }).tag

    expect(styleTag).toContain('--umber-palette-primary:#1b5fd1')
    expect(styleTag).toContain(':where(:root)')
  })
})
