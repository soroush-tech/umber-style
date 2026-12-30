import { renderToStaticMarkup } from 'react-dom/server'
import { expectTypeOf } from 'vitest'
import { themeScript } from '@umber-style/core'
import { ThemeScript as WebThemeScript } from './index'
import { ThemeScript as NativeThemeScript } from './index.native'
import { ThemeScript } from '@umber-style/react-hybrid'

const options = { names: ['light', 'dark'], defaultTheme: 'system' }

/** One shared source: the script in the head, as a page for both platforms renders it. */
function Head() {
  return <ThemeScript names={['light', 'dark']} defaultTheme="system" nonce="n0nce" />
}

describe('ThemeScript in shared code', () => {
  it('type-checks as one source for the hybrid entry, with the props of the web one', () => {
    expectTypeOf(ThemeScript).parameter(0).toHaveProperty('names')
    expectTypeOf(Head).returns.toBeObject()
    expect(typeof ThemeScript).toBe('function')
  })

  it('on the web renders the script of the React binding', () => {
    expect(renderToStaticMarkup(<WebThemeScript {...options} />)).toBe(
      `<script>${themeScript(options)}</script>`
    )
  })

  it('on React Native renders nothing', () => {
    expect(NativeThemeScript()).toBeNull()
    expect(renderToStaticMarkup(<NativeThemeScript />)).toBe('')
  })
})
