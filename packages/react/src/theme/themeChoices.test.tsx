import { act, Suspense, use, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import {
  themeAttributes,
  themeScript,
  type CachePlugin,
  type ThemeChoices,
} from '@umber-style/core'
import { setPageChoiceSource } from '@umber-style/core/internal'
import { resetForTests } from '@umber-style/core/testing'
import { ChoicesRoot } from '../choices'
import { configure } from '..'
import { useSelectTheme, useSwitchTheme } from '../hooks'
import { createStyle } from '../style/createStyle'

// What a server renders with the choices of a request, and what the browser makes of it: the render of a
// hydration agrees with the HTML, and what is stored in the browser corrects it before the paint.

const light = { palette: { text: '#111111' } }
const dark = { palette: { text: '#eeeeee' } }
const themes = { light, dark }
const PAGE = 'umber-theme'
const PANEL = 'umber-theme%3Apanel'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-theme')
  localStorage.clear()
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

interface Setup {
  readonly choices?: ThemeChoices
  readonly controlled?: 'light' | 'dark'
  readonly pageDefault?: 'light' | 'system'
}

/** A page with its switch and a panel with its own, and in each what the hooks and `useTheme()` read. */
function createApp({ choices, controlled, pageDefault = 'light' }: Setup, children?: ReactNode) {
  const { ThemeProvider, useTheme } = createStyle(light, {
    prefix: 'tc',
    hasServerStyleElements: false,
  })
  function Probe({ at, switchKey }: { at: string; switchKey?: string }) {
    const [name] = useSwitchTheme(switchKey)
    const [current, , names] = useSelectTheme(switchKey)
    const theme = useTheme() as unknown as typeof light
    return <i id={at}>{`${name}/${current}/${names.join()}/${theme.palette.text}`}</i>
  }
  return (
    <ChoicesRoot choices={choices}>
      <ThemeProvider themes={themes} defaultTheme={pageDefault} system>
        <Probe at="page" />
        <ThemeProvider themes={themes} defaultTheme="light" switchKey="panel" theme={controlled}>
          <Probe at="panel" switchKey="panel" />
        </ThemeProvider>
        {children}
      </ThemeProvider>
    </ChoicesRoot>
  )
}

/** The HTML that a server, which has no `document`, makes of the app. */
function renderOnServer(setup: Setup): string {
  vi.stubGlobal('document', undefined)
  try {
    return renderToString(createApp(setup))
  } finally {
    vi.unstubAllGlobals()
  }
}

const read = (id: string) => document.getElementById(id)?.textContent
const panelAttribute = () =>
  document.getElementById('panel')?.parentElement?.getAttribute('data-theme')
const rootAttribute = () => document.documentElement.getAttribute('data-theme')

/**
 * The document as the browser has it before React runs: `<html>` as the server wrote it, the storage, and the
 * scripts of the head and of the panel.
 */
function load(setup: Setup, stored: Record<string, string>): { host: Element; html: string } {
  const html = renderOnServer(setup)
  const options = {
    names: ['light', 'dark'],
    defaultTheme: setup.pageDefault ?? 'light',
    system: true,
  }
  // What a server component has after `readThemeChoices`, for the attributes and the script.
  setPageChoiceSource(() => setup.choices)
  for (const [name, value] of Object.entries(themeAttributes(options))) {
    document.documentElement.setAttribute(name, value)
  }
  for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value)
  new Function(themeScript(options))()
  setPageChoiceSource(undefined)
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = html
  for (const script of host.querySelectorAll('script')) {
    const current = vi.spyOn(document, 'currentScript', 'get').mockReturnValue(script)
    new Function(script.textContent as string)()
    current.mockRestore()
  }
  return { host, html }
}

/** Hydrates the app over `host` and gives what was said to the console or recovered from. */
async function hydrate(host: Element, setup: Setup, children?: ReactNode) {
  const problems: unknown[] = []
  vi.spyOn(console, 'error').mockImplementation((...said) => problems.push(said))
  vi.spyOn(console, 'warn').mockImplementation((...said) => problems.push(said))
  await act(async () => {
    roots.push(
      hydrateRoot(host, createApp(setup, children), {
        onRecoverableError: (error) => problems.push(error),
      })
    )
  })
  return problems
}

const LIGHT = 'light/light/light,dark,system/#111111'
const DARK = 'dark/dark/light,dark,system/#eeeeee'
// The panel does not follow the device: it has no 'system'.
const PANEL_LIGHT = 'light/light/light,dark/#111111'
const PANEL_DARK = 'dark/dark/light,dark/#eeeeee'

describe('a server render with choices', () => {
  it('shows the chosen theme of the page and of a panel to what reads it', () => {
    const html = renderOnServer({ choices: { [PAGE]: 'dark', [PANEL]: 'dark' } })
    expect(html).toContain('<i id="page">dark/dark//#eeeeee</i>')
    expect(html).toContain('<i id="panel">dark/dark//#eeeeee</i>')
    expect(html).toMatch(/<div data-theme="dark" class="[^"]+"><script>/)
  })

  it("shows 'system' for a page that follows the device", () => {
    const html = renderOnServer({ choices: { [PAGE]: 'system' } })
    expect(html).toContain('<i id="page">system/system//#111111</i>')
  })

  it('ignores a choice that is no name of the switch', () => {
    const html = renderOnServer({ choices: { [PAGE]: 'sepia', [PANEL]: 'constructor' } })
    expect(html).toContain('<i id="page">undefined/undefined//#111111</i>')
    expect(html).toContain('<i id="panel">undefined/undefined//#111111</i>')
    expect(html).toContain('data-theme="light"')
  })

  it('takes the name of a controlled provider over the choice', () => {
    const html = renderOnServer({ controlled: 'dark', choices: { [PANEL]: 'light' } })
    expect(html).toContain('<i id="panel">dark/dark//#eeeeee</i>')
    expect(html).toMatch(/<div data-theme="dark"/)
  })

  it('passes the choices through a provider with no switch', () => {
    const { ThemeProvider } = createStyle(light, { prefix: 'tc', hasServerStyleElements: false })
    function Name() {
      const [name] = useSwitchTheme('panel')
      return <i>{`name:${name}`}</i>
    }
    const html = renderToString(
      <ChoicesRoot choices={{ [PANEL]: 'dark' }}>
        <ThemeProvider themes={themes} defaultTheme="light">
          <ThemeProvider themes={themes}>
            <ThemeProvider themes={themes} defaultTheme="light" switchKey="panel">
              <Name />
            </ThemeProvider>
          </ThemeProvider>
        </ThemeProvider>
      </ChoicesRoot>
    )
    expect(html).toContain('name:dark')
  })

  it('is as before with no choices', () => {
    const html = renderOnServer({})
    expect(html).toContain('<i id="page">undefined/undefined//#111111</i>')
    expect(html).toContain('<i id="panel">undefined/undefined//#111111</i>')
  })
})

describe('the hydration of a page with choices', () => {
  it('agrees with the server where the choices are what is stored', async () => {
    const setup = { choices: { [PAGE]: 'dark', [PANEL]: 'dark' } }
    const { host, html } = load(setup, { 'umber-theme': 'dark', 'umber-theme:panel': 'dark' })
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe(DARK)
    expect(read('panel')).toBe(PANEL_DARK)
    expect(panelAttribute()).toBe('dark')
    expect(rootAttribute()).toBe('dark')
    expect(host.querySelector('script')?.textContent).toBe(
      new DOMParser().parseFromString(html, 'text/html').querySelector('script')?.textContent
    )
  })

  it.each([
    ['nothing is stored', {}],
    ['another name is stored', { 'umber-theme': 'light', 'umber-theme:panel': 'light' }],
  ] as const)('corrects a stale choice where %s', async (_case, stored) => {
    const setup = { choices: { [PAGE]: 'dark', [PANEL]: 'dark' } }
    const { host } = load(setup, stored)
    expect(panelAttribute()).toBe('light')
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe(LIGHT)
    expect(read('panel')).toBe(PANEL_LIGHT)
    expect(panelAttribute()).toBe('light')
    expect(rootAttribute()).toBe('light')
  })

  it('takes a stored name where the request had no choice', async () => {
    const setup = { choices: {} }
    const { host } = load(setup, { 'umber-theme': 'dark' })
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe(DARK)
  })

  it("follows the device with 'system', chosen or stale", async () => {
    const setup = { choices: { [PAGE]: 'system' } }
    const { host } = load(setup, { 'umber-theme': 'system' })
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe('system/system/light,dark,system/#111111')
    expect(rootAttribute()).toBe('system')
  })

  it("corrects a stale 'system'", async () => {
    const setup = { choices: { [PAGE]: 'system' } }
    const { host } = load(setup, {})
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe(LIGHT)
    expect(rootAttribute()).toBe('light')
  })

  it('takes a stale attribute off a page whose default follows the system', async () => {
    const setup = { pageDefault: 'system', choices: { [PAGE]: 'dark' } } as const
    const { host } = load(setup, {})
    expect(rootAttribute()).toBeNull()
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe('system/system/light,dark,system/#111111')
    expect(rootAttribute()).toBeNull()
  })

  it('keeps the name of a controlled provider', async () => {
    const setup = { controlled: 'dark', choices: { [PANEL]: 'light' } } as const
    const { host } = load(setup, {})
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('panel')).toBe(PANEL_DARK)
    expect(panelAttribute()).toBe('dark')
  })

  it('is as before with no choices', async () => {
    const { host } = load({}, { 'umber-theme': 'dark', 'umber-theme:panel': 'dark' })
    expect(await hydrate(host, {})).toEqual([])
    expect(read('page')).toBe(DARK)
    expect(read('panel')).toBe(PANEL_DARK)
  })

  it('corrects a stale choice before the paint', async () => {
    const setup = { choices: { [PAGE]: 'dark', [PANEL]: 'dark' } }
    const { host } = load(setup, {})
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false })
    // A layout effect of the hydration commit queues a microtask, which runs after what that commit renders
    // again at once, and before any passive effect or paint.
    const seen = await new Promise((resolve) => {
      function Paint() {
        useLayoutEffect(() => {
          queueMicrotask(() => resolve([read('page'), read('panel'), panelAttribute()]))
        }, [])
        return null
      }
      // The server rendered no element for `Paint`, so its hydration agrees.
      roots.push(hydrateRoot(host, createApp(setup, <Paint />)))
    })
    expect(seen).toEqual([
      expect.stringContaining('#111111'),
      expect.stringContaining('#111111'),
      'light',
    ])
  })
})

/** A page whose choices change and whose second panel is mounted by a navigation, with what each render showed. */
function createRouted(stream?: Promise<void> | 'sent') {
  const { ThemeProvider, useTheme } = createStyle(light, {
    prefix: 'tc',
    hasServerStyleElements: false,
  })
  const seen: string[] = []
  let change: (choices: ThemeChoices | undefined) => void = () => {}
  let mount: () => void = () => {}
  function Probe({ at, switchKey }: { at: string; switchKey?: string }) {
    const [name] = useSwitchTheme(switchKey)
    const [current] = useSelectTheme(switchKey)
    const theme = useTheme() as unknown as typeof light
    const text = `${name}/${current}/${theme.palette.text}`
    if (at === 'late') seen.push(text)
    return <i id={at}>{text}</i>
  }
  // What streams in later: it hydrates after the providers above it did.
  function Gate() {
    if (stream instanceof Promise) use(stream)
    return <Probe at="streamed" />
  }
  const panel = (at: string) => (
    <ThemeProvider themes={themes} defaultTheme="light" switchKey={at}>
      <Probe at={at} switchKey={at} />
    </ThemeProvider>
  )
  function App({ first }: { first: ThemeChoices | undefined }) {
    const [choices, setChoices] = useState(first)
    const [isThere, setThere] = useState(false)
    change = setChoices
    mount = () => setThere(true)
    // The same elements while only the choices change, so that nothing but the providers can pass that on.
    const page = useMemo(
      () => (
        <>
          <Probe at="page" />
          {panel('panel')}
          {stream && (
            <Suspense fallback={null}>
              <Gate />
            </Suspense>
          )}
          {isThere && panel('late')}
        </>
      ),
      [isThere]
    )
    return (
      <ChoicesRoot choices={choices}>
        <ThemeProvider themes={themes} defaultTheme="light">
          {page}
        </ThemeProvider>
      </ChoicesRoot>
    )
  }
  return { App, seen, change: () => change, mount: () => mount }
}

/** Hydrates a routed page whose server was told `first`, with `kept` in the storage. */
async function hydrateRouted(
  first: ThemeChoices | undefined,
  kept: Record<string, string>,
  wait?: Promise<void>
) {
  vi.stubGlobal('document', undefined)
  const server = createRouted(wait && 'sent')
  const html = renderToString(<server.App first={first} />)
  vi.unstubAllGlobals()
  for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, value)
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = html
  const routed = createRouted(wait)
  const problems: unknown[] = []
  vi.spyOn(console, 'error').mockImplementation((...said) => problems.push(said))
  await act(async () => {
    roots.push(
      hydrateRoot(host, <routed.App first={first} />, {
        onRecoverableError: (error) => problems.push(error),
      })
    )
  })
  return { ...routed, problems, host }
}

/** The page without its inline scripts, which no one runs twice. */
const markup = (host: Element) => host.innerHTML.replace(/<script.*?<\/script>/g, '')

describe('choices after the hydration', () => {
  const darkChoices = { [PAGE]: 'dark', [PANEL]: 'dark' }
  const lightChoices = { [PAGE]: 'light', [PANEL]: 'light' }
  const kept = { 'umber-theme': 'dark', 'umber-theme:panel': 'dark' }

  it.each([
    ['another value', darkChoices, lightChoices],
    ['none', darkChoices, undefined],
    ['the first one', undefined, lightChoices],
  ])('change nothing when they become %s', async (_case, first, next) => {
    const routed = await hydrateRouted(first, kept)
    const panel = document.getElementById('panel')
    const before = markup(routed.host)
    await act(async () => routed.change()(next))
    expect(markup(routed.host)).toBe(before)
    expect(document.getElementById('panel')).toBe(panel)
    expect(read('page')).toBe('dark/dark/#eeeeee')
    expect(panelAttribute()).toBe('dark')
    expect(rootAttribute()).toBe('dark')
    expect(routed.problems).toEqual([])
  })

  it('are still the first ones for a part of the page that hydrates after they changed', async () => {
    let open = () => {}
    const wait = new Promise<void>((resolve) => (open = resolve))
    const routed = await hydrateRouted(darkChoices, kept, wait)
    const sent = document.getElementById('streamed')
    await act(async () => routed.change()(lightChoices))
    await act(async () => open())
    expect(read('streamed')).toBe('dark/dark/#eeeeee')
    // Hydrated where it is, not thrown away and rendered again.
    expect(document.getElementById('streamed')).toBe(sent)
    expect(routed.problems).toEqual([])
  })

  it('are not what a provider mounted by a navigation shows: the store is', async () => {
    const stale = { ...darkChoices, 'umber-theme%3Alate': 'dark' }
    const routed = await hydrateRouted(stale, { 'umber-theme:late': 'light' })
    await act(async () => routed.mount()())
    expect(read('late')).toBe('light/light/#111111')
    expect(routed.seen.join()).not.toContain('dark')
    expect(document.getElementById('late')?.parentElement?.getAttribute('data-theme')).toBe('light')
  })
})

describe('the choices of a plugin of configure', () => {
  let request: ThemeChoices | undefined
  let asked = 0
  const plugin: CachePlugin = {
    name: 'test-choices',
    declaration: () => undefined,
    readThemeChoices: () => {
      asked += 1
      return request
    },
  }

  beforeEach(() => {
    asked = 0
    configure({ plugins: [plugin] })
  })

  afterEach(() => resetForTests())

  it('are what the server renders and what a provider below passes on', () => {
    request = { [PAGE]: 'dark', [PANEL]: 'dark' }
    const html = renderOnServer({})
    expect(html).toContain('<i id="page">dark/dark//#eeeeee</i>')
    expect(html).toContain('<i id="panel">dark/dark//#eeeeee</i>')
  })

  it('are asked once, by the outermost provider', () => {
    request = { [PAGE]: 'dark' }
    renderOnServer({})
    expect(asked).toBe(1)
  })

  it('hydrate with what the plugin gives in the browser', async () => {
    request = { [PAGE]: 'dark', [PANEL]: 'dark' }
    const { host } = load({}, { 'umber-theme': 'dark', 'umber-theme:panel': 'dark' })
    expect(await hydrate(host, {})).toEqual([])
    expect(read('panel')).toBe(PANEL_DARK)
  })

  it('give way to those from above', () => {
    request = { [PAGE]: 'light' }
    const html = renderOnServer({ choices: { [PAGE]: 'dark' } })
    expect(html).toContain('<i id="page">dark/dark//#eeeeee</i>')
  })
})
