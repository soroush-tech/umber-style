import { act, type ReactElement } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { createCache, createMemorySheet, extractPageStyles } from '@umber-style/core'
import { createStyle } from './createStyle'

const theme = { palette: { primary: '#0000ff' } }

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** The components of the page over a cache of the server, which writes to no page, or of the browser. */
function createApp(options: { isServer?: boolean; speedy?: boolean }) {
  const cache = createCache({
    prefix: 'so',
    speedy: options.speedy,
    sheet: options.isServer ? createMemorySheet() : undefined,
  })
  const { styled } = createStyle(theme, { prefix: 'so', cache })
  const Tone = styled('div')<{ tone: string }>({ color: 'red' }, ({ tone }) => ({ color: tone }))
  const Title = styled('p', { name: 'Title' })({ fontSize: 28 })
  const LargeTitle = styled(Title, { name: 'LargeTitle' })<{ size: number }>(({ size }) => ({
    fontSize: size,
  }))
  return { cache, Tone, LargeTitle }
}

/** What the server sends for `element`: its markup, and the style element of the page. */
function renderPage(cache: ReturnType<typeof createCache>, element: ReactElement) {
  const html = renderToString(element)
  const { css } = extractPageStyles(cache, html)
  return { html, style: `<style data-precedence="so" data-href="so-page">${css}</style>` }
}

const readColor = () => getComputedStyle(document.querySelector('#root div') as Element).color

describe('the classes of a server and those of the browser', () => {
  // The style elements that the server build renders in place, which React leaves in front of the markup.
  // The element of `extractPageStyles` is in the head too: it is of the key that the browser writes to.
  it.each([
    [true, ''],
    [false, ''],
    [true, '<style data-style="so">@layer so-theme{:root{--so-x:1;}}</style>'],
    [false, '<style data-style="so"></style>'],
  ])(
    'a changed prop wins over the base that a server sent in the body (speedy: %s, in the head: "%s")',
    async (speedy, head) => {
      const server = createApp({ isServer: true })
      const { html, style } = renderPage(server.cache, <server.Tone tone="green" />)
      document.head.innerHTML = head
      document.body.innerHTML = `<div id="root">${style}${html}</div>`
      expect(readColor()).toBe('rgb(0, 128, 0)')

      const { Tone } = createApp({ speedy })
      const onRecoverableError = vi.fn()
      const root = await act(async () =>
        hydrateRoot(document.getElementById('root') as Element, <Tone tone="green" />, {
          onRecoverableError,
        })
      )
      expect(readColor()).toBe('rgb(0, 128, 0)')
      for (const [tone, color] of [
        ['blue', 'rgb(0, 0, 255)'],
        ['black', 'rgb(0, 0, 0)'],
        ['green', 'rgb(0, 128, 0)'],
      ]) {
        await act(async () => root.render(<Tone tone={tone} />))
        expect(readColor()).toBe(color)
      }
      expect(onRecoverableError).not.toHaveBeenCalled()
      expect(document.querySelectorAll('#root style')).toHaveLength(1)
    }
  )

  it('the props of a wrapper win over the component it wraps in the CSS of a page, whatever their names are', () => {
    const { cache, LargeTitle } = createApp({ isServer: true })
    const { html, style } = renderPage(cache, <LargeTitle size={36} />)
    document.head.innerHTML = style
    document.body.innerHTML = html
    expect(getComputedStyle(document.querySelector('p') as Element).fontSize).toBe('36px')
  })
})
