// @vitest-environment node
import { Writable } from 'node:stream'
import { themeAttributes, themeScript } from '@umber-style/core'
import { configure, createStyle, useSwitchTheme } from '@umber-style/react'
import {
  createStyle as createVueStyle,
  useSwitchTheme as useVueSwitchTheme,
} from '@umber-style/vue'
import { Suspense, use } from 'react'
import { renderToPipeableStream, renderToString } from 'react-dom/server'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToWebStream } from 'vue/server-renderer'
import { themeCookie } from './cookie'
import { withThemeCookies } from './request'

const light = { palette: { text: '#111111' } }
const themes = { light, dark: { palette: { text: '#eeeeee' } } }

configure({ plugins: [themeCookie()] })

/** A wait that the test ends. */
function gate() {
  let open = () => {}
  const wait = new Promise<void>((resolve) => (open = resolve))
  return { wait, open }
}

const react = createStyle(light, { prefix: 'req', hasServerStyleElements: false })

function Name() {
  const [name] = useSwitchTheme()
  return <i>{`name:${name}`}</i>
}

function ReactPage({ wait }: { wait?: Promise<void> }) {
  function Late() {
    if (wait !== undefined) use(wait)
    return (
      <react.ThemeProvider themes={themes} defaultTheme="light" switchKey="panel">
        <Name />
      </react.ThemeProvider>
    )
  }
  return (
    <react.ThemeProvider themes={themes} defaultTheme="light">
      <Name />
      <Suspense fallback="wait">
        <Late />
      </Suspense>
    </react.ThemeProvider>
  )
}

/** The whole of a streamed render of the React page. */
const stream = (cookie: string, wait: Promise<void>) =>
  withThemeCookies(cookie, () => {
    let html = ''
    return new Promise<string>((resolve) => {
      const sink = new Writable({
        write(chunk, _encoding, done) {
          html += String(chunk)
          done()
        },
        final(done) {
          resolve(html)
          done()
        },
      })
      const { pipe } = renderToPipeableStream(<ReactPage wait={wait} />, {
        onShellReady: () => pipe(sink),
      })
    })
  })

describe('withThemeCookies', () => {
  it('gives the render the choices of the request, and returns what it returns', () => {
    const html = withThemeCookies('umber.umber-theme=dark', () => renderToString(<ReactPage />))
    expect(html.match(/name:dark/g)).toHaveLength(2)
  })

  it('gives none to a render outside it', () => {
    expect(renderToString(<ReactPage />)).toContain('name:undefined')
  })

  it('gives themeAttributes and themeScript the choices of the request, and outside it the default', () => {
    const options = { names: ['light', 'dark'], defaultTheme: 'light' }
    const read = () => ({ attributes: themeAttributes(options), script: themeScript(options) })
    const outside = read()
    const chosen = withThemeCookies('umber.umber-theme=dark', read)
    const none = withThemeCookies(undefined, read)
    expect(outside.attributes).toEqual({ 'data-theme': 'light' })
    expect(none.attributes).toEqual({ 'data-theme': 'light' })
    expect(chosen.attributes).toEqual({
      'data-theme': 'dark',
      'data-umber-choices': 'umber-theme=dark',
    })
    // The text depends on no cookie, so a policy can allow it by hash; with the plugin it corrects.
    expect(chosen.script).toBe(none.script)
    expect(chosen.script).toBe(outside.script)
    expect(chosen.script).toContain('removeAttribute')
  })

  it('keeps each request its own, while one streams and another renders', async () => {
    const late = gate()
    const streamed = stream('umber.umber-theme=dark', late.wait)
    const other = withThemeCookies('umber.umber-theme=light', () => renderToString(<ReactPage />))
    late.open()
    expect(other.match(/name:light/g)).toHaveLength(2)
    expect(other).not.toContain('name:dark')
    const html = await streamed
    expect(html.match(/name:dark/g)).toHaveLength(2)
    expect(html).not.toContain('name:light')
  })

  it('keeps two streams of Vue their own choices', async () => {
    const vue = createVueStyle(light, { prefix: 'vreq' })
    const VueName = defineComponent({
      setup() {
        const [name] = useVueSwitchTheme()
        return () => h('i', `name:${name.value}`)
      },
    })
    const render = (cookie: string, wait: Promise<void>) => {
      const Late = defineComponent({
        async setup() {
          await wait
          return () =>
            h(
              vue.ThemeProvider,
              { themes, defaultTheme: 'light', switchKey: 'panel' },
              { default: () => h(VueName) }
            )
        },
      })
      const Page = defineComponent({
        setup: () => () =>
          h(
            vue.ThemeProvider,
            { themes, defaultTheme: 'light' },
            { default: () => [h(VueName), h(Late)] }
          ),
      })
      return withThemeCookies(cookie, () =>
        new Response(renderToWebStream(createSSRApp(Page))).text()
      )
    }
    const first = gate()
    const second = gate()
    const dark = render('umber.umber-theme=dark', first.wait)
    const other = render('umber.umber-theme=light', second.wait)
    second.open()
    first.open()
    expect((await dark).match(/name:dark/g)).toHaveLength(2)
    expect((await other).match(/name:light/g)).toHaveLength(2)
  })
})

describe('the example of request.docs.md', () => {
  it('renders one request with its cookies', () => {
    const request = { headers: { cookie: 'umber.umber-theme=dark' } }
    const App = () => (
      <react.ThemeProvider themes={themes} defaultTheme="light">
        <Name />
      </react.ThemeProvider>
    )
    const html = withThemeCookies(request.headers.cookie, () => renderToString(<App />))
    expect(html).toContain('name:dark')
  })
})
