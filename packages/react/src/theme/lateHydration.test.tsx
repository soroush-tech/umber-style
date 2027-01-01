import {
  act,
  Profiler,
  Suspense,
  use,
  useContext,
  useLayoutEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { createEngine, type ThemeChoices } from '@umber-style/core'
import { ChoicesRoot } from '../choices'
import { useSwitchTheme } from '../hooks'
import { bindEngine as bindServer } from '../style/createStyle.server'
import { bindEngine as bindClient, createStyle } from '../style/createStyle'
import type { CacheFunction } from '../server/serverContext'

// A part of the page inside a `Suspense` boundary hydrates after the rest, when the providers already hold
// the theme of the browser. It first renders with the theme that the server rendered, so React keeps the
// server's HTML, and then with the current one.

const light = { name: 'light', palette: { text: '#111111' } }
const dark = { name: 'dark', palette: { text: '#eeeeee' } }
const themes = { light, dark }
const PAGE = 'umber-theme'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.innerHTML = ''
  for (const element of document.head.querySelectorAll('style')) element.remove()
  document.documentElement.removeAttribute('data-theme')
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A device that prefers dark. */
function preferDark() {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

let count = 0

/** A style of its own, and what reads its theme into the markup. */
function setup() {
  count += 1
  const style = createStyle(light, { prefix: `late${count}`, hasServerStyleElements: false })
  const { useTheme, withTheme } = style
  const readName = (theme: unknown) => (theme as typeof light).name
  const Name = ({ id = 'name' }: { id?: string }) => <p id={id}>{readName(useTheme())}</p>
  const Wrapped = withTheme(({ theme }: { theme?: unknown }) => <p id="name">{readName(theme)}</p>)
  return { ...style, Name, Wrapped: Wrapped as ComponentType }
}

/** What a part of the page waits for in the browser; nothing on a server. */
type Gate = { wait?: Promise<void> }

function Waiting({ gate, children }: { gate: Gate; children: ReactNode }) {
  if (gate.wait) use(gate.wait)
  return children
}

/** A boundary whose content waits for `gate`. */
const boundary = (gate: Gate, children: ReactNode) => (
  <Suspense fallback="wait">
    <Waiting gate={gate}>{children}</Waiting>
  </Suspense>
)

const read = (id = 'name') => document.getElementById(id)?.textContent

/** The HTML that a server, which has no `document`, makes of `app`. */
function renderOnServer(app: ReactNode): string {
  const own = document
  vi.stubGlobal('document', undefined)
  try {
    return renderToString(app)
  } finally {
    vi.stubGlobal('document', own)
  }
}

/**
 * Renders `app` as a server does (with no document), stores `stored`, and hydrates it. Gives what was said
 * to the console or recovered from, and the server's element of `id`.
 */
async function hydrate(app: ReactNode, stored: Record<string, string>, id = 'name') {
  const html = renderOnServer(app)
  for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value)
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = html
  const node = document.getElementById(id)
  const problems: unknown[] = []
  vi.spyOn(console, 'error').mockImplementation((...said) => problems.push(said))
  vi.spyOn(console, 'warn').mockImplementation((...said) => problems.push(said))
  await act(async () => {
    roots.push(hydrateRoot(host, app, { onRecoverableError: (error) => problems.push(error) }))
  })
  return { host, node, problems }
}

const isKept = (node: Element | null, id = 'name') => document.getElementById(id) === node

describe('a boundary that hydrates after the rest of the page', () => {
  const darkStored = { 'umber-theme': 'dark' }
  const darkChoices = { [PAGE]: 'dark' }
  const lightChoices = { [PAGE]: 'light' }

  it.each<[string, ThemeChoices | undefined, Record<string, string>, string]>([
    ['a stored choice', undefined, darkStored, 'dark'],
    ['a stale choice of the request', lightChoices, darkStored, 'dark'],
    ['a right choice of the request', darkChoices, darkStored, 'dark'],
    ['a choice of the request that is no longer stored', darkChoices, {}, 'light'],
    ['nothing stored', undefined, {}, 'light'],
  ])('keeps the HTML of useTheme() with %s', async (_case, choices, stored, shown) => {
    const { ThemeProvider, Name } = setup()
    const app = (
      <ChoicesRoot choices={choices}>
        <ThemeProvider themes={themes} defaultTheme="light">
          {boundary({}, <Name />)}
        </ThemeProvider>
      </ChoicesRoot>
    )
    const { node, problems } = await hydrate(app, stored)
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe(shown)
  })

  it("keeps the HTML with 'system' on a dark device", async () => {
    preferDark()
    const { ThemeProvider, Name } = setup()
    const app = (
      <ThemeProvider themes={themes} defaultTheme="system" system>
        {boundary({}, <Name />)}
      </ThemeProvider>
    )
    const { node, problems } = await hydrate(app, {})
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('dark')
  })

  it('keeps the HTML of withTheme', async () => {
    const { ThemeProvider, Wrapped } = setup()
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        {boundary({}, <Wrapped />)}
      </ThemeProvider>
    )
    const { node, problems } = await hydrate(app, darkStored)
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('dark')
  })

  it('keeps the HTML under a panel around the boundary, and of a panel inside it', async () => {
    const { ThemeProvider, Name } = setup()
    const panel = (switchKey: string, children: ReactNode) => (
      <ThemeProvider themes={themes} defaultTheme="light" switchKey={switchKey}>
        {children}
      </ThemeProvider>
    )
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        {panel('panel', boundary({}, <Name id="around" />))}
        {boundary({}, panel('other', <Name id="inside" />))}
      </ThemeProvider>
    )
    const sent = renderOnServer(app)
    expect(sent).toContain('<p id="around">light</p>')
    const stored = { 'umber-theme:panel': 'dark', 'umber-theme:other': 'dark' }
    const { node, problems } = await hydrate(app, stored, 'inside')
    expect(problems).toEqual([])
    expect(isKept(node, 'inside')).toBe(true)
    expect(read('around')).toBe('dark')
    expect(read('inside')).toBe('dark')
  })

  it('keeps the HTML and the class of a nested provider whose theme reads the one above', async () => {
    const { ThemeProvider, Name, useTheme } = setup()
    const Text = () => <i id="text">{(useTheme() as unknown as typeof light).palette.text}</i>
    const inner = (
      <ThemeProvider theme={(above) => ({ palette: { text: `${above.palette.text}00` } })}>
        <Name />
        <Text />
      </ThemeProvider>
    )
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        {boundary({}, inner)}
      </ThemeProvider>
    )
    const { node, host, problems } = await hydrate(app, darkStored)
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('dark')
    expect(read('text')).toBe('#eeeeee00')
    // The class is the one that the browser makes of the current theme, not the one that the server sent.
    const fresh = document.body.appendChild(document.createElement('div'))
    await act(async () => {
      const root = createRoot(fresh)
      roots.push(root)
      root.render(app)
    })
    const wrapperClass = (container: Element) => container.querySelector('div')?.className
    expect(wrapperClass(host)).toBe(wrapperClass(fresh))
  })

  it('keeps the HTML below a nested provider around the boundary', async () => {
    const { ThemeProvider, Name } = setup()
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider theme={{ palette: { text: '#ff0000' } }}>
          {boundary({}, <Name />)}
        </ThemeProvider>
      </ThemeProvider>
    )
    const { node, problems } = await hydrate(app, darkStored)
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('dark')
  })

  it('renders the attribute of the server in ThemeScope, then the current one', async () => {
    const { ThemeProvider, ThemeScope } = setup()
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider themes={themes} defaultTheme="light" switchKey="panel">
          {boundary(
            {},
            <ThemeScope>
              <p id="name">content</p>
            </ThemeScope>
          )}
        </ThemeProvider>
      </ThemeProvider>
    )
    const { node, problems } = await hydrate(app, { 'umber-theme:panel': 'dark' })
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(node?.parentElement?.getAttribute('data-theme')).toBe('dark')
  })

  it('keeps the HTML of one that still waits when the theme is switched', async () => {
    const { ThemeProvider, Name } = setup()
    let change: (next: string) => void = () => {}
    function Switch() {
      const [, setTheme] = useSwitchTheme()
      useLayoutEffect(() => void (change = setTheme), [setTheme])
      return null
    }
    const gate: Gate = {}
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        <Switch />
        {boundary(gate, <Name />)}
      </ThemeProvider>
    )
    const html = renderOnServer(app)
    localStorage.setItem('umber-theme', 'dark')
    let open = () => {}
    gate.wait = new Promise<void>((resolve) => (open = resolve))
    const host = document.body.appendChild(document.createElement('div'))
    host.innerHTML = html
    const node = document.getElementById('name')
    const problems: unknown[] = []
    vi.spyOn(console, 'error').mockImplementation((...said) => problems.push(said))
    await act(async () => {
      roots.push(hydrateRoot(host, app, { onRecoverableError: (error) => problems.push(error) }))
    })
    expect(read()).toBe('light')
    await act(async () => change('light'))
    await act(async () => change('dark'))
    await act(async () => open())
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('dark')
  })

  it('keeps the HTML after the theme prop of the provider changed', async () => {
    const { ThemeProvider, Name } = setup()
    let change: (name: 'light' | 'dark') => void = () => {}
    const gate: Gate = {}
    const inside = boundary(gate, <Name />)
    function App() {
      const [theme, setTheme] = useState<'light' | 'dark'>('light')
      useLayoutEffect(() => void (change = setTheme), [setTheme])
      return (
        <ThemeProvider themes={themes} defaultTheme="light" theme={theme}>
          {inside}
        </ThemeProvider>
      )
    }
    const html = renderOnServer(<App />)
    let open = () => {}
    gate.wait = new Promise<void>((resolve) => (open = resolve))
    const host = document.body.appendChild(document.createElement('div'))
    host.innerHTML = html
    const node = document.getElementById('name')
    const problems: unknown[] = []
    vi.spyOn(console, 'error').mockImplementation((...said) => problems.push(said))
    await act(async () => {
      roots.push(
        hydrateRoot(host, <App />, { onRecoverableError: (error) => problems.push(error) })
      )
    })
    await act(async () => change('dark'))
    await act(async () => open())
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('dark')
  })
})

describe('the renders of the readers of a theme', () => {
  /** Counts the renders of what `Name` renders, under its `id`. */
  function counted(renders: Record<string, number>, id: string, children: ReactNode) {
    return (
      <Profiler id={id} onRender={() => (renders[id] = (renders[id] ?? 0) + 1)}>
        {children}
      </Profiler>
    )
  }

  it('are one for a component hydrated or mounted with the current theme', async () => {
    const { ThemeProvider, Name } = setup()
    const renders: Record<string, number> = {}
    let show: () => void = () => {}
    function Later() {
      const [isShown, setShown] = useState(false)
      useLayoutEffect(() => void (show = () => setShown(true)), [])
      return isShown ? counted(renders, 'mounted', <Name id="mounted" />) : null
    }
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        {boundary({}, counted(renders, 'late', <Name id="late" />))}
        <Later />
      </ThemeProvider>
    )
    await hydrate(app, {}, 'late')
    expect(renders).toEqual({ late: 1 })
    await act(async () => show())
    expect(renders).toEqual({ late: 1, mounted: 1 })
  })

  it('are one for providers and wrappers that hydrate with nothing changed', async () => {
    const { ThemeProvider, ThemeScope, Name } = setup()
    const renders: Record<string, number> = {}
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider theme={{ palette: { text: '#ff0000' } }}>
          {boundary(
            {},
            counted(
              renders,
              'late',
              <ThemeProvider theme={{}}>
                <ThemeScope>
                  <Name />
                </ThemeScope>
              </ThemeProvider>
            )
          )}
        </ThemeProvider>
      </ThemeProvider>
    )
    const { problems } = await hydrate(app, {})
    expect(problems).toEqual([])
    expect(renders).toEqual({ late: 1 })
  })

  it('give a component mounted after a switch the current theme at its first render', async () => {
    const { ThemeProvider, Name, useTheme } = setup()
    const seen: string[] = []
    let show: () => void = () => {}
    function Mounted() {
      seen.push((useTheme() as unknown as typeof light).name)
      return null
    }
    function Later() {
      const [isShown, setShown] = useState(false)
      useLayoutEffect(() => void (show = () => setShown(true)), [])
      return isShown ? <Mounted /> : null
    }
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        {boundary({}, <Name />)}
        <Later />
      </ThemeProvider>
    )
    await hydrate(app, { 'umber-theme': 'dark' })
    await act(async () => show())
    expect(seen).toEqual(['dark'])
  })

  it('give what an app provides itself to the theme context', async () => {
    const { ThemeProvider, ThemeContext, Name } = setup()
    const given = { ...light, name: 'own' }
    function Own({ children }: { children: ReactNode }) {
      const above = useContext(ThemeContext)
      expect(above).toBeDefined()
      return <ThemeContext.Provider value={given}>{children}</ThemeContext.Provider>
    }
    const app = (
      <ThemeProvider themes={themes} defaultTheme="light">
        <Own>{boundary({}, <Name />)}</Own>
      </ThemeProvider>
    )
    const { node, problems } = await hydrate(app, { 'umber-theme': 'dark' })
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('own')
  })
})

describe('a boundary under a provider of the server build', () => {
  const requestCache: CacheFunction = (make) => {
    let value: ReturnType<typeof make> | undefined
    return () => (value ??= make())
  }

  it('keeps the HTML of useTheme() with a stored choice', async () => {
    const engine = createEngine(light, { prefix: 'lateserver' })
    const server = bindServer(engine, requestCache)
    const { useTheme } = bindClient(engine)
    const Name = () => <p id="name">{(useTheme() as unknown as typeof light).name}</p>
    const panel = (children: ReactNode) => (
      <server.ThemeProvider themes={themes} defaultTheme="light" switchKey="panel">
        {children}
      </server.ThemeProvider>
    )
    const app = (
      <server.ThemeProvider themes={themes} defaultTheme="light">
        {panel(boundary({}, <Name />))}
      </server.ThemeProvider>
    )
    const { node, problems } = await hydrate(app, { 'umber-theme:panel': 'dark' })
    expect(problems).toEqual([])
    expect(isKept(node)).toBe(true)
    expect(read()).toBe('dark')
  })
})
