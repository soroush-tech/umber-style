import { createApp, createSSRApp, defineComponent, h, nextTick, ref, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from './createStyle'
import { useSwitchTheme } from './useSwitchTheme'

const light = { palette: { text: '#111111' } }
const dark = { palette: { text: '#eeeeee' } }
const themes = { light, dark }
const panel = { light: { palette: { text: '#aa0000' } }, dark: { palette: { text: '#00aaaa' } } }

const stored = new Map<string, string>()
const apps: { unmount(): void }[] = []

beforeEach(() => {
  stored.clear()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
  })
})

afterEach(() => {
  for (const app of apps.splice(0)) app.unmount()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('data-theme')
})

let count = 0

function setup(options: { nonce?: string } = {}) {
  const prefix = `sw${++count}`
  const style = createStyle(light, {
    prefix,
    cache: createCache({ hasLayers: true, prefix, sheet: createMemorySheet(), ...options }),
  })
  const counter = { renders: 0 }
  const Box = style.styled('div')(({ theme }) => {
    counter.renders++
    return { color: theme.palette.text }
  })
  return { ...style, Box, counter }
}

function mount(component: Component) {
  const element = document.createElement('div')
  document.body.appendChild(element)
  const app = createApp(component)
  app.mount(element)
  apps.push({
    unmount() {
      app.unmount()
      element.remove()
    },
  })
  return { element, app }
}

/** Reads the name of a switch and the text color of the theme; its setter goes to `setters`. */
function createProbe(useTheme: () => { value: typeof light }, key?: string) {
  const setters: ((name: string) => void)[] = []
  const Probe = defineComponent({
    setup() {
      const [name, setTheme] = useSwitchTheme(key)
      const theme = useTheme()
      setters.push(setTheme)
      return () => h('output', `${name.value ?? 'none'} ${theme.value.palette.text}`)
    },
  })
  return { Probe, setters }
}

describe('the switch of the page', () => {
  it('shows the default while nothing is chosen, and writes it on <html>', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Probe))
    )
    await nextTick()
    expect(element.textContent).toBe('light #111111')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('gives a client-only mount the name of the default while nothing is chosen', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'dark' }, () => h(Probe))
    )
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee')
  })

  it('takes the name that a script put on <html>, and shows its theme', async () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Probe))
    )
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee')
  })

  it('restores the stored choice of a client-only mount before the browser can paint', async () => {
    stored.set('umber-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Probe))
    )
    // <html> is written in the mounted hook, and the re-render is a microtask: both come before a paint.
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee')
  })

  it('sets the name: stores it, writes <html>, and renders no styled component again', async () => {
    const { ThemeProvider, useTheme, Box, counter } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => [h(Box), h(Probe)])
    )
    const before = counter.renders
    setters[0]('dark')
    await nextTick()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(stored.get('umber-theme')).toBe('dark')
    expect(element.querySelector('output')?.textContent).toBe('dark #eeeeee')
    expect(counter.renders).toBe(before)
  })

  it('ignores a name that the set does not have, with a warning in development', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Probe))
    )
    setters[0]('sepia')
    await nextTick()
    expect(element.textContent).toBe('light #111111')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"sepia" is not one of the names'))
  })

  it('stops holding the switch when the provider unmounts', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    mount(() => h(ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Probe)))
    apps.pop()?.unmount()
    setters[0]('dark')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no ThemeProvider holds the switch'))
  })

  it('follows the theme prop when it is given, ignores the switch, and gives the hook its name', async () => {
    document.documentElement.setAttribute('data-theme', 'light')
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light', theme: 'dark' }, () => h(Probe))
    )
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    setters[0]('light')
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee')
    expect(stored.get('umber-theme')).toBe('light')
  })

  it('follows the theme prop when it changes, and takes the stored choice when it goes', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const name = ref<string | undefined>('dark')
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light', theme: name.value }, () => h(Probe))
    )
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    name.value = 'light'
    await nextTick()
    expect(element.textContent).toBe('light #111111')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    stored.set('umber-theme', 'dark')
    name.value = undefined
    await nextTick()
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('gives the hook of a controlled provider no name in a server render', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const html = await renderToString(
      createSSRApp(() =>
        h(ThemeProvider, { themes, defaultTheme: 'light', theme: 'dark' }, () => h(Probe))
      )
    )
    expect(html).toContain('none #eeeeee')
  })
})

describe('the switch of a nested provider', () => {
  it('renders its default, a script first, the nonce, and sets a name on the wrapper', async () => {
    const { ThemeProvider, useTheme, Box, counter } = setup({ nonce: 'abc' })
    const { Probe, setters } = createProbe(useTheme, 'panel')
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { themes: panel, defaultTheme: 'light', switchKey: 'panel' }, () => [
          h(Box),
          h(Probe),
        ])
      )
    )
    await nextTick()
    const wrapper = element.firstElementChild as HTMLElement
    expect(wrapper.getAttribute('data-theme')).toBe('light')
    expect(wrapper.firstElementChild?.tagName).toBe('SCRIPT')
    expect(wrapper.firstElementChild?.getAttribute('nonce')).toBe('abc')
    expect(wrapper.firstElementChild?.textContent).toContain('"key":"umber-theme:panel"')
    expect(element.querySelector('output')?.textContent).toBe('light #aa0000')
    const before = counter.renders
    setters[0]('dark')
    await nextTick()
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
    expect(stored.get('umber-theme:panel')).toBe('dark')
    expect(element.querySelector('output')?.textContent).toBe('dark #00aaaa')
    expect(counter.renders).toBe(before)
  })

  it('follows the theme prop when it changes, on its wrapper too', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme, 'panel')
    const name = ref<string | undefined>('dark')
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
        h(
          ThemeProvider,
          { themes: panel, defaultTheme: 'light', switchKey: 'panel', theme: name.value },
          () => h(Probe)
        )
      )
    )
    const wrapper = element.firstElementChild as HTMLElement
    await nextTick()
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
    expect(element.querySelector('output')?.textContent).toBe('dark #00aaaa')
    name.value = 'light'
    await nextTick()
    expect(wrapper.getAttribute('data-theme')).toBe('light')
    expect(element.querySelector('output')?.textContent).toBe('light #aa0000')
  })

  it('takes the name that the script put on its wrapper before it hydrates', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme, 'panel')
    const App = () =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { themes: panel, defaultTheme: 'light', switchKey: 'panel' }, () =>
          h(Probe)
        )
      )
    const markup = await renderToString(createSSRApp(App))
    expect(markup).toContain('data-theme="light"')
    const host = document.createElement('div')
    // What the script did before the app ran.
    host.innerHTML = markup.replace('data-theme="light"', 'data-theme="dark"')
    document.body.appendChild(host)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = createSSRApp(App)
    app.mount(host)
    apps.push({ unmount: () => app.unmount() })
    await nextTick()
    expect(host.querySelector('output')?.textContent).toBe('dark #00aaaa')
    expect(warn).not.toHaveBeenCalled()
    host.remove()
  })

  it('has a switch independent of the page, and a follower inside it', async () => {
    const { ThemeProvider, useTheme } = setup()
    const page = createProbe(useTheme)
    const own = createProbe(useTheme, 'panel')
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => [
        h(page.Probe),
        h(ThemeProvider, { themes: panel, defaultTheme: 'light', switchKey: 'panel' }, () => [
          h(own.Probe),
          h(ThemeProvider, { themes: { light: {}, dark: {} }, defaultTheme: 'light' }, () =>
            h('i')
          ),
        ]),
      ])
    )
    page.setters[0]('dark')
    await nextTick()
    const [pageOutput, panelOutput] = [...element.querySelectorAll('output')]
    expect(pageOutput.textContent).toBe('dark #eeeeee')
    expect(panelOutput.textContent).toBe('light #aa0000')
    own.setters[0]('dark')
    await nextTick()
    expect(pageOutput.textContent).toBe('dark #eeeeee')
    expect(panelOutput.textContent).toBe('dark #00aaaa')
  })

  it('has no attribute for system until a name is chosen', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme, 'panel')
    const { element } = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { themes: panel, defaultTheme: 'system', switchKey: 'panel' }, () =>
          h(Probe)
        )
      )
    )
    const wrapper = element.firstElementChild as HTMLElement
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    setters[0]('dark')
    await nextTick()
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
  })
})

describe('a switch with nothing above or inside it', () => {
  it('has a panel below a provider given one theme, and with no content', () => {
    const { ThemeProvider } = setup()
    const { element } = mount(() =>
      h(ThemeProvider, { theme: light }, () =>
        h(ThemeProvider, { themes: panel, defaultTheme: 'dark', switchKey: 'panel' })
      )
    )
    const wrapper = element.firstElementChild as HTMLElement
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
    expect(wrapper.children).toHaveLength(1)
  })
})
