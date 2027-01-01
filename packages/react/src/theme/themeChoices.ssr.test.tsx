// @vitest-environment node
import { Suspense, use } from 'react'
// The Web Streams build: the Node entry of `react-dom/server` has `renderToReadableStream` from React
// 19.2 on only.
import { renderToReadableStream } from 'react-dom/server.browser'
import { ChoicesRoot } from '../choices'
import { useSwitchTheme } from '../hooks'
import { createStyle } from '../style/createStyle'

const light = { palette: { text: '#111111' } }
const themes = { light, dark: { palette: { text: '#eeeeee' } } }

describe('two server renders at the same time', () => {
  it('each show the choice of their own request', async () => {
    const { ThemeProvider } = createStyle(light, { prefix: 'two', hasServerStyleElements: false })
    function Name() {
      const [name] = useSwitchTheme('panel')
      return <i>{`name:${name}`}</i>
    }
    function Gate({ wait }: { wait: Promise<void> }) {
      use(wait)
      return (
        <ThemeProvider themes={themes} defaultTheme="light" switchKey="panel">
          <Name />
        </ThemeProvider>
      )
    }
    /** One request with `choice`, whose render waits for `open` before it reads it. */
    const request = (choice: string) => {
      let open = () => {}
      const wait = new Promise<void>((resolve) => (open = resolve))
      const html = renderToReadableStream(
        <ChoicesRoot choices={{ 'umber-theme%3Apanel': choice }}>
          <ThemeProvider themes={themes} defaultTheme="light">
            <Suspense fallback={null}>
              <Gate wait={wait} />
            </Suspense>
          </ThemeProvider>
        </ChoicesRoot>
      ).then(async (stream) => {
        await stream.allReady
        return new Response(stream).text()
      })
      return { open, html }
    }
    const first = request('dark')
    const second = request('light')
    second.open()
    first.open()
    expect(await first.html).toContain('name:dark')
    expect(await second.html).toContain('name:light')
  })
})
