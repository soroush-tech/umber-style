import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { CachePlugin } from '@umber-style/core'
import { createDefaultStyle } from './defaultStyle'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A stand-in plugin: `margin-left` as it is under `:dir(ltr)`, and as `margin-right` under `:dir(rtl)`. */
const sides: CachePlugin = {
  name: 'sides',
  conditions: [':dir(ltr)', ':dir(rtl)'],
  fallback: '@supports not selector(:dir(ltr))',
  declaration: (property, value) =>
    property === 'margin-left' && typeof value === 'string'
      ? [
          [property, value, ':dir(ltr)'],
          ['margin-right', value, ':dir(rtl)'],
        ]
      : undefined,
}

/** The app of one default style configured with the plugin: a styled element. */
function createApp() {
  const style = createDefaultStyle()
  style.configure({ prefix: 'hyp', plugins: [sides] })
  const Box = style.styled('div', { name: 'Box' })({ marginLeft: 4, color: 'red' })
  return { style, app: <Box data-testid="box">hello</Box> }
}

describe('a server render and the hydration of a default style with plugins', () => {
  it('give the same classes: the browser takes the conditional rules the server sent, and writes none again', async () => {
    vi.stubGlobal('document', undefined)
    const html = renderToString(createApp().app)
    vi.unstubAllGlobals()
    expect(html).toContain(':dir(rtl){margin-right:4px;}')
    expect(html).toContain('@supports not selector(:dir(ltr))')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const box = container.querySelector('[data-testid="box"]') as HTMLElement
    const serverClass = box.className

    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { style, app } = createApp()
    await act(async () => {
      hydrateRoot(container, app)
    })
    expect(error).not.toHaveBeenCalled()
    expect(container.querySelector('[data-testid="box"]')).toBe(box)
    expect(box.className).toBe(serverClass)
    expect(style.getEngine().cache.extract().css).not.toContain('margin')
  })
})
