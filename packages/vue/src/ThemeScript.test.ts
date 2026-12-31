import { createApp, createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { themeScript } from '@umber-style/core'
import { ThemeScript } from './ThemeScript'

const options = { names: ['light', 'dark'], defaultTheme: 'system' }

describe('ThemeScript', () => {
  it('renders one script with the text of themeScript', async () => {
    const html = await renderToString(createSSRApp(ThemeScript, options))
    expect(html).toBe(`<script>${themeScript(options)}</script>`)
  })

  it('puts the nonce on the script, and none when it has none', async () => {
    expect(await renderToString(createSSRApp(ThemeScript, { ...options, nonce: 'n0nce' }))).toBe(
      `<script nonce="n0nce">${themeScript(options)}</script>`
    )
    expect(await renderToString(createSSRApp(ThemeScript, options))).not.toContain('nonce')
  })

  it('passes the attribute, the storage key and the system names to the script', async () => {
    const full = {
      names: ['day', 'night'],
      defaultTheme: 'system',
      attribute: 'data-mode',
      storageKey: 'mode',
      system: { light: 'day', dark: 'night' },
    }
    expect(await renderToString(createSSRApp(ThemeScript, full))).toBe(
      `<script>${themeScript(full)}</script>`
    )
  })

  it('renders the text into a script element in the browser', () => {
    const root = document.createElement('div')
    createApp({ render: () => h(ThemeScript, { ...options, nonce: 'n' }) }).mount(root)
    const script = root.querySelector('script')
    expect(script?.textContent).toBe(themeScript(options))
    expect(script?.nonce).toBe('n')
  })

  it('renders the text that corrects a server, with choices', async () => {
    const chosen = { ...options, choices: { 'umber-theme': 'dark' } }
    const html = await renderToString(createSSRApp(ThemeScript, chosen))
    expect(html).toBe(`<script>${themeScript(chosen)}</script>`)
    expect(html).not.toBe(`<script>${themeScript(options)}</script>`)
  })
})
