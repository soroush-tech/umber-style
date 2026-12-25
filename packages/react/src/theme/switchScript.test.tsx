import { act, StrictMode, useState, type ReactNode } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { createCache, createEngine, createMemorySheet } from '@umber-style/core'
import { bindEngine as bindServer } from '../style/createStyle.server'
import { createStyle } from '../style/createStyle'

// The inline script of a provider with a `switchKey` is in the HTML a server sends, and in no render that
// only the browser makes, in both builds of the provider. A file of its own: React warns about a script tag
// once for each load of its module.

const light = { palette: { text: '#111111' } }
const themes = { light, dark: { palette: { text: '#eeeeee' } } }

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let count = 0
const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** A switch area inside the page's provider, of the build named. */
function setup(build: 'client' | 'server') {
  const prefix = `sc${++count}`
  const options = { prefix, cache: createCache({ prefix, sheet: createMemorySheet() }) }
  const { ThemeProvider } =
    build === 'client'
      ? createStyle(light, options)
      : bindServer(createEngine(light, options), (make) => make)
  const area = () => (
    <ThemeProvider themes={themes} defaultTheme="light" switchKey="panel">
      <i />
    </ThemeProvider>
  )
  const page = (children: ReactNode) => (
    <ThemeProvider themes={themes} defaultTheme="light">
      {children}
    </ThemeProvider>
  )
  return { area, page }
}

function createHost(html = '') {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.appendChild(host)
  return host
}

describe.each(['client', 'server'] as const)('the switch script, %s build', (build) => {
  it('is not rendered by a page rendered only in the browser', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { area, page } = setup(build)
    const host = createHost()
    const root = createRoot(host)
    roots.push(root)
    act(() => root.render(<StrictMode>{page(area())}</StrictMode>))
    expect(host.querySelector('i')).not.toBeNull()
    expect(host.querySelector('script')).toBeNull()
    expect(error).not.toHaveBeenCalled()
  })

  it('is in the server HTML and stays through hydration', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const recovered = vi.fn()
    const { area, page } = setup(build)
    const app = <StrictMode>{page(area())}</StrictMode>
    const host = createHost(renderToString(app))
    const script = host.querySelector('script')
    expect(script?.textContent).toContain('umber-theme:panel')
    act(() => {
      roots.push(hydrateRoot(host, app, { onRecoverableError: recovered }))
    })
    expect(host.querySelector('script')).toBe(script)
    expect(recovered).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  it('is not rendered by a provider mounted after hydration', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { area, page } = setup(build)
    let show = () => {}
    const Later = () => {
      const [isShown, setIsShown] = useState(false)
      show = () => setIsShown(true)
      return isShown ? area() : null
    }
    const app = page(<Later />)
    const host = createHost(renderToString(app))
    act(() => {
      roots.push(hydrateRoot(host, app))
    })
    act(() => show())
    expect(host.querySelector('i')).not.toBeNull()
    expect(host.querySelector('script')).toBeNull()
    expect(error).not.toHaveBeenCalled()
  })
})
