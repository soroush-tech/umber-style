import { renderToStaticMarkup } from 'react-dom/server'
import { themeScript } from '@umber-style/core'
import { configure } from '..'
import { ThemeScript } from './ThemeScript'

const options = { names: ['light', 'dark'], defaultTheme: 'system' }

describe('ThemeScript', () => {
  it('renders one script with the text of themeScript', () => {
    const html = renderToStaticMarkup(<ThemeScript {...options} />)
    expect(html).toBe(`<script>${themeScript(options)}</script>`)
  })

  it('puts the nonce on the script, and none when it has none', () => {
    expect(renderToStaticMarkup(<ThemeScript {...options} nonce="n0nce" />)).toBe(
      `<script nonce="n0nce">${themeScript(options)}</script>`
    )
    expect(renderToStaticMarkup(<ThemeScript {...options} />)).not.toContain('nonce')
  })

  it('passes the attribute, the storage key and the system names to the script', () => {
    const full = {
      names: ['day', 'night'],
      defaultTheme: 'system',
      attribute: 'data-mode',
      storageKey: 'mode',
      system: { light: 'day', dark: 'night' },
    }
    expect(renderToStaticMarkup(<ThemeScript {...full} />)).toBe(
      `<script>${themeScript(full)}</script>`
    )
  })

  it('throws for options the core rejects', () => {
    expect(() => renderToStaticMarkup(<ThemeScript names={[]} defaultTheme="x" />)).toThrow(
      'names must be'
    )
  })

  it('renders the text that corrects a server, with a plugin that gives choices', () => {
    const plain = themeScript(options)
    configure({
      plugins: [
        {
          name: 'reader',
          declaration: () => undefined,
          readThemeChoices: () => ({ 'umber-theme': 'dark' }),
        },
      ],
    })
    const html = renderToStaticMarkup(<ThemeScript {...options} />)
    expect(html).toBe(`<script>${themeScript(options)}</script>`)
    expect(html).not.toBe(`<script>${plain}</script>`)
  })
})
