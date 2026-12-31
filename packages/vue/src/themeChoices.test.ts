import { createApp, createSSRApp, defineComponent, h, nextTick, shallowRef, type VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { themeAttributes, themeScript, type ThemeChoices } from '@umber-style/core'
import { createStyle } from './createStyle'
import { useSelectTheme, useSwitchTheme } from './useSwitchTheme'

// What a server renders with the choices of a request, and what the browser makes of it: the hydration
// agrees with the HTML, and what is stored in the browser corrects it before the paint.

const light = { palette: { text: '#111111' } }
const dark = { palette: { text: '#eeeeee' } }
const themes = { light, dark }
const PAGE = 'umber-theme'
const PANEL = 'umber-theme%3Apanel'

const apps: { unmount(): void }[] = []
const stored = new Map<string, string>()

beforeEach(() => {
  stored.clear()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
  })
})

afterEach(() => {
  for (const app of apps.splice(0)) app.unmount()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-theme')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

interface Setup {
  readonly choices?: ThemeChoices
  readonly panelChoices?: ThemeChoices
  readonly controlled?: 'light' | 'dark'
  readonly pageDefault?: 'light' | 'system'
}

/** A page with its switch and a panel with its own, and in each what the composables and `useTheme()` read. */
function createPage({ choices, panelChoices, controlled, pageDefault = 'light' }: Setup) {
  const { ThemeProvider, useTheme } = createStyle(light, { prefix: 'tc' })
  const Probe = defineComponent({
    props: {
      at: { type: String, required: true },
      switchKey: { type: String, default: undefined },
    },
    setup(props) {
      const [name] = useSwitchTheme(props.switchKey)
      const [current, , names] = useSelectTheme(props.switchKey)
      const theme = useTheme()
      return () =>
        h(
          'i',
          { id: props.at },
          `${name.value}/${current.value}/${names.value.join()}/${(theme.value as typeof light).palette.text}`
        )
    },
  })
  return defineComponent({
    setup: () => () =>
      h(
        ThemeProvider,
        { themes, defaultTheme: pageDefault, system: true, choices },
        {
          default: () => [
            h(Probe, { at: 'page' }),
            h(
              ThemeProvider,
              {
                themes,
                defaultTheme: 'light',
                switchKey: 'panel',
                theme: controlled,
                choices: panelChoices,
              },
              { default: () => [h(Probe, { at: 'panel', switchKey: 'panel' })] }
            ),
          ],
        }
      ),
  })
}

/** The HTML that a server, which has no `document`, makes of the page. */
async function renderOnServer(setup: Setup): Promise<string> {
  const page = createPage(setup)
  vi.stubGlobal('document', undefined)
  try {
    return await renderToString(createSSRApp(page))
  } finally {
    vi.stubGlobal('document', documentOfTest)
  }
}
const documentOfTest = document

const read = (id: string) => document.getElementById(id)?.textContent
const panelElement = () => document.getElementById('panel')?.parentElement
const panelAttribute = () => panelElement()?.getAttribute('data-theme')
const rootAttribute = () => document.documentElement.getAttribute('data-theme')

/**
 * The document as the browser has it before Vue runs: `<html>` as the server wrote it, the storage, and the
 * scripts of the head and of the panel.
 */
async function load(setup: Setup, kept: Record<string, string>): Promise<Element> {
  const html = await renderOnServer(setup)
  const options = {
    names: ['light', 'dark'],
    defaultTheme: setup.pageDefault ?? 'light',
    system: true,
    choices: setup.choices,
  }
  for (const [name, value] of Object.entries(themeAttributes(options))) {
    document.documentElement.setAttribute(name, value)
  }
  for (const [key, value] of Object.entries(kept)) stored.set(key, value)
  new Function(themeScript(options))()
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = html
  for (const script of host.querySelectorAll('script')) {
    const current = vi.spyOn(document, 'currentScript', 'get').mockReturnValue(script)
    new Function(script.textContent as string)()
    current.mockRestore()
  }
  return host
}

/** Hydrates the page over `host`; gives what was said to the console. */
async function hydrate(host: Element, setup: Setup) {
  const problems: unknown[] = []
  vi.spyOn(console, 'error').mockImplementation((...said) => problems.push(said))
  vi.spyOn(console, 'warn').mockImplementation((...said) => problems.push(said))
  const app = createSSRApp(createPage(setup))
  app.mount(host)
  apps.push(app)
  // A microtask later, which is before the paint.
  await nextTick()
  return problems
}

const LIGHT = 'light/light/light,dark,system/#111111'
const DARK = 'dark/dark/light,dark,system/#eeeeee'
// The panel does not follow the device: it has no 'system'.
const PANEL_LIGHT = 'light/light/light,dark/#111111'
const PANEL_DARK = 'dark/dark/light,dark/#eeeeee'

describe('a server render with choices', () => {
  it('passes the choices through a provider with no switch', async () => {
    const { ThemeProvider } = createStyle(light, { prefix: 'tc' })
    const Name = defineComponent({
      setup() {
        const [name] = useSwitchTheme('panel')
        return () => h('i', `name:${name.value}`)
      },
    })
    const panel = () =>
      h(
        ThemeProvider,
        { themes, defaultTheme: 'light', switchKey: 'panel' },
        { default: () => h(Name) }
      )
    const follower = () => h(ThemeProvider, { themes }, { default: panel })
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h(
            ThemeProvider,
            { themes, defaultTheme: 'light', choices: { [PANEL]: 'dark' } },
            { default: follower }
          ),
      })
    )
    expect(html).toContain('name:dark')
  })

  it('shows the chosen theme of the page and of a panel to what reads it', async () => {
    const html = await renderOnServer({ choices: { [PAGE]: 'dark', [PANEL]: 'dark' } })
    expect(html).toContain('<i id="page">dark/dark//#eeeeee</i>')
    expect(html).toContain('<i id="panel">dark/dark//#eeeeee</i>')
    expect(html).toContain('data-theme="dark"')
  })

  it('ignores a choice that is no name of the switch, and is as before with none', async () => {
    const cases: (ThemeChoices | undefined)[] = [
      { [PAGE]: 'sepia', [PANEL]: 'constructor' },
      {},
      undefined,
    ]
    for (const choices of cases) {
      const html = await renderOnServer({ choices })
      expect(html).toContain('<i id="page">undefined/undefined//#111111</i>')
      expect(html).toContain('<i id="panel">undefined/undefined//#111111</i>')
      expect(html).toContain('data-theme="light"')
    }
  })

  it('takes the name of a controlled provider over the choice, and a panel its own choices', async () => {
    const controlled = await renderOnServer({ controlled: 'dark', choices: { [PANEL]: 'light' } })
    expect(controlled).toContain('<i id="panel">dark/dark//#eeeeee</i>')
    const own = await renderOnServer({
      choices: { [PANEL]: 'light' },
      panelChoices: { [PANEL]: 'dark' },
    })
    expect(own).toContain('<i id="panel">dark/dark//#eeeeee</i>')
  })
})

describe('the hydration of a page with choices', () => {
  it('agrees with the server where the choices are what is stored', async () => {
    const setup = { choices: { [PAGE]: 'dark', [PANEL]: 'dark' } }
    const host = await load(setup, { 'umber-theme': 'dark', 'umber-theme:panel': 'dark' })
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe(DARK)
    expect(read('panel')).toBe(PANEL_DARK)
    expect(panelAttribute()).toBe('dark')
    expect(rootAttribute()).toBe('dark')
  })

  it.each([
    ['nothing is stored', {}],
    ['another name is stored', { 'umber-theme': 'light', 'umber-theme:panel': 'light' }],
  ] as const)('corrects a stale choice before the paint where %s', async (_case, kept) => {
    const setup = { choices: { [PAGE]: 'dark', [PANEL]: 'dark' } }
    const host = await load(setup, kept)
    expect(panelAttribute()).toBe('light')
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe(LIGHT)
    expect(read('panel')).toBe(PANEL_LIGHT)
    expect(panelAttribute()).toBe('light')
    expect(rootAttribute()).toBe('light')
  })

  it("follows the device with 'system', chosen or stale", async () => {
    const setup = { choices: { [PAGE]: 'system' } }
    const host = await load(setup, { 'umber-theme': 'system' })
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe('system/system/light,dark,system/#111111')
    expect(rootAttribute()).toBe('system')
  })

  it('takes a stale attribute off a page whose default follows the system', async () => {
    const setup = { pageDefault: 'system', choices: { [PAGE]: 'dark' } } as const
    const host = await load(setup, {})
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('page')).toBe('system/system/light,dark,system/#111111')
    expect(rootAttribute()).toBeNull()
  })

  it('keeps the name of a controlled provider', async () => {
    const setup = { controlled: 'dark', choices: { [PANEL]: 'light' } } as const
    const host = await load(setup, {})
    expect(await hydrate(host, setup)).toEqual([])
    expect(read('panel')).toBe(PANEL_DARK)
    expect(panelAttribute()).toBe('dark')
  })

  it('is as before with no choices', async () => {
    const host = await load({}, { 'umber-theme': 'dark', 'umber-theme:panel': 'dark' })
    expect(await hydrate(host, {})).toEqual([])
    expect(read('page')).toBe(DARK)
    expect(read('panel')).toBe(PANEL_DARK)
  })
})

describe('a page that only the browser renders', () => {
  it('shows what is stored, never the choice', async () => {
    const host = document.body.appendChild(document.createElement('div'))
    const app = createApp(createPage({ choices: { [PAGE]: 'dark', [PANEL]: 'dark' } }))
    app.mount(host)
    apps.push(app)
    expect(host.innerHTML).not.toContain('dark/dark')
    expect(host.innerHTML).not.toContain('data-theme="dark"')
    await nextTick()
    expect(read('page')).toBe(LIGHT)
    expect(read('panel')).toBe(PANEL_LIGHT)
    expect(panelAttribute()).toBe('light')
  })
})

/** A page whose `choices` change and whose second panel is mounted by a navigation, with what each render showed. */
function createRouted(first: ThemeChoices | undefined) {
  const { ThemeProvider, useTheme } = createStyle(light, { prefix: 'tc' })
  const choices = shallowRef(first)
  const isThere = shallowRef(false)
  const seen: string[] = []
  const Probe = defineComponent({
    props: {
      at: { type: String, required: true },
      switchKey: { type: String, default: undefined },
    },
    setup(props) {
      const [name, setTheme] = useSwitchTheme(props.switchKey)
      const [current] = useSelectTheme(props.switchKey)
      const theme = useTheme()
      return () => {
        const text = `${name.value}/${current.value}/${(theme.value as typeof light).palette.text}`
        if (props.at === 'late') seen.push(text)
        return h('button', { id: props.at, onClick: () => setTheme('light') }, text)
      }
    },
  })
  const panel = (at: string, content: () => VNode) =>
    h(
      ThemeProvider,
      { themes, defaultTheme: 'light', switchKey: at },
      { default: () => [content()] }
    )
  const Page = defineComponent({
    setup: () => () =>
      h(
        ThemeProvider,
        { themes, defaultTheme: 'light', choices: choices.value },
        {
          default: () => [
            h(Probe, { at: 'page' }),
            panel('panel', () => h(Probe, { at: 'panel', switchKey: 'panel' })),
            isThere.value ? panel('late', () => h(Probe, { at: 'late', switchKey: 'late' })) : null,
          ],
        }
      ),
  })
  return { Page, choices, isThere, seen }
}

/** Hydrates a routed page whose server was told `first`, with `kept` in the storage. */
async function hydrateRouted(first: ThemeChoices | undefined, kept: Record<string, string>) {
  const server = createRouted(first)
  vi.stubGlobal('document', undefined)
  const html = await renderToString(createSSRApp(server.Page))
  vi.stubGlobal('document', documentOfTest)
  for (const [key, value] of Object.entries(kept)) stored.set(key, value)
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = html
  const routed = createRouted(first)
  const app = createSSRApp(routed.Page)
  app.mount(host)
  apps.push(app)
  await nextTick()
  return routed
}

describe('choices after the hydration', () => {
  const darkChoices = { [PAGE]: 'dark', [PANEL]: 'dark' }
  const lightChoices = { [PAGE]: 'light', [PANEL]: 'light' }

  it.each([
    ['another value', darkChoices, lightChoices],
    ['none', darkChoices, undefined],
    ['the first one', undefined, lightChoices],
  ])('change nothing when they become %s', async (_case, first, next) => {
    const routed = await hydrateRouted(first, {
      'umber-theme': 'dark',
      'umber-theme:panel': 'dark',
    })
    const panel = document.getElementById('panel')
    const before = document.body.innerHTML.replace(/<script.*?<\/script>/g, '')
    routed.choices.value = next
    await nextTick()
    expect(document.body.innerHTML.replace(/<script.*?<\/script>/g, '')).toBe(before)
    expect(document.getElementById('panel')).toBe(panel)
    expect(read('page')).toBe('dark/dark/#eeeeee')
    expect(rootAttribute()).toBe('dark')
  })

  it('are not what a provider mounted by a navigation shows: the store is', async () => {
    const stale = { ...darkChoices, 'umber-theme%3Alate': 'dark' }
    const routed = await hydrateRouted(stale, { 'umber-theme:late': 'light' })
    routed.isThere.value = true
    await nextTick()
    await nextTick()
    expect(read('late')).toBe('light/light/#111111')
    expect(routed.seen.join()).not.toContain('dark')
    expect(document.getElementById('late')?.parentElement?.getAttribute('data-theme')).toBe('light')
  })
})
