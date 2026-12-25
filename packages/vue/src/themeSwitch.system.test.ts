import { createApp, createSSRApp, defineComponent, h, nextTick, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from './createStyle'
import { useSelectTheme } from './useSwitchTheme'

// A switch that follows the device (`'system'`), and `useSelectTheme`, its picker.

const light = { palette: { text: '#111111' } }
const dark = { palette: { text: '#eeeeee' } }
const themes = { light, dark }

const stored = new Map<string, string>()
const listeners = new Set<() => void>()
const device = { isDark: false }
const apps: (() => void)[] = []
let count = 0

beforeEach(() => {
  stored.clear()
  listeners.clear()
  device.isDark = false
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
  })
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return device.isDark
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }))
})

afterEach(() => {
  for (const unmount of apps.splice(0)) unmount()
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('data-theme')
})

function setDevice(isDark: boolean) {
  device.isDark = isDark
  for (const listener of listeners) listener()
}

function setup() {
  const prefix = `sy${++count}`
  return createStyle(light, {
    prefix,
    cache: createCache({ hasLayers: true, prefix, sheet: createMemorySheet() }),
  })
}

function mount(component: Component) {
  const element = document.createElement('div')
  document.body.appendChild(element)
  const app = createApp(component)
  app.mount(element)
  apps.push(() => {
    app.unmount()
    element.remove()
  })
  return element
}

/** Writes what `useSelectTheme` gives and the text color of the theme; its setter goes to `setters`. */
function createProbe(useTheme: () => { value: typeof light }, key?: string) {
  const setters: ((name: string) => void)[] = []
  const Probe = defineComponent({
    setup() {
      const [current, setTheme, names] = useSelectTheme(key)
      const theme = useTheme()
      setters.push(setTheme)
      return () =>
        h('output', `${current.value ?? 'none'} ${theme.value.palette.text} ${names.value.join()}`)
    },
  })
  return { Probe, setters }
}

describe('a switch of the page that follows the device', () => {
  it('goes system, light, dark and back, and follows the device only on system', async () => {
    // What no one chose: a script of an earlier release, or a server.
    document.documentElement.setAttribute('data-theme', 'dark')
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const element = mount(() => h(ThemeProvider, { themes, system: true }, () => h(Probe)))
    const root = document.documentElement
    const shown = () => element.textContent
    await nextTick()
    expect(shown()).toBe('system #111111 light,dark,system')
    expect(root.hasAttribute('data-theme')).toBe(false)
    setDevice(true)
    await nextTick()
    expect(shown()).toBe('system #eeeeee light,dark,system')
    setters[0]('light')
    await nextTick()
    expect(shown()).toBe('light #111111 light,dark,system')
    expect(root.getAttribute('data-theme')).toBe('light')
    expect(listeners.size).toBe(0)
    setters[0]('dark')
    await nextTick()
    expect(stored.get('umber-theme')).toBe('dark')
    setters[0]('system')
    await nextTick()
    expect(stored.size).toBe(0)
    expect(root.hasAttribute('data-theme')).toBe(false)
    expect(shown()).toBe('system #eeeeee light,dark,system')
    setDevice(false)
    await nextTick()
    expect(shown()).toBe('system #111111 light,dark,system')
  })

  it('follows the device from a named default once system is chosen, with the name on <html>', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme)
    const element = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'dark', system: true }, () => h(Probe))
    )
    const root = document.documentElement
    await nextTick()
    expect(element.textContent).toBe('dark #eeeeee light,dark,system')
    expect(listeners.size).toBe(0)
    setters[0]('system')
    await nextTick()
    expect(element.textContent).toBe('system #111111 light,dark,system')
    expect(root.getAttribute('data-theme')).toBe('system')
    expect(stored.get('umber-theme')).toBe('system')
    setDevice(true)
    await nextTick()
    expect(root.getAttribute('data-theme')).toBe('system')
    expect(element.textContent).toBe('system #eeeeee light,dark,system')
    setters[0]('light')
    await nextTick()
    expect(root.getAttribute('data-theme')).toBe('light')
    expect(listeners.size).toBe(0)
  })

  it('takes a stored system on mount, not the default on the panel', async () => {
    stored.set('umber-theme:panel', 'system')
    device.isDark = true
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme, 'panel')
    const element = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { themes, defaultTheme: 'light', switchKey: 'panel', system: true }, () =>
          h(Probe)
        )
      )
    )
    await nextTick()
    expect(element.querySelector('output')?.textContent).toBe('system #eeeeee light,dark,system')
    expect(element.firstElementChild?.getAttribute('data-theme')).toBe('system')
  })

  it('offers no system without a light and a dark theme, and stops listening on unmount', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const element = mount(() =>
      h(ThemeProvider, { themes: { pink: light, blue: dark } }, () => h(Probe))
    )
    await nextTick()
    expect(element.textContent).toBe('pink #111111 pink,blue')
    const other = setup()
    mount(() => h(other.ThemeProvider, { themes, system: true, switchKey: undefined }))
    expect(listeners.size).toBe(1)
    apps.pop()?.()
    expect(listeners.size).toBe(0)
  })

  it('renders none and no names on the server', async () => {
    const { ThemeProvider, useTheme } = setup()
    const { Probe } = createProbe(useTheme)
    const html = await renderToString(
      createSSRApp(() => h(ThemeProvider, { themes, system: true }, () => h(Probe)))
    )
    expect(html).toContain('none #111111 </output>')
  })
})

describe('a panel that follows the device', () => {
  it('has no attribute while following, and shows the theme of the device', async () => {
    device.isDark = true
    const { ThemeProvider, useTheme } = setup()
    const { Probe, setters } = createProbe(useTheme, 'panel')
    const element = mount(() =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { themes, defaultTheme: 'system', switchKey: 'panel' }, () => h(Probe))
      )
    )
    const wrapper = element.firstElementChild as HTMLElement
    const output = () => element.querySelector('output')?.textContent
    await nextTick()
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    expect(output()).toBe('system #eeeeee light,dark,system')
    setters[0]('light')
    await nextTick()
    expect(wrapper.getAttribute('data-theme')).toBe('light')
    setters[0]('system')
    await nextTick()
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    expect(stored.size).toBe(0)
    expect(output()).toBe('system #eeeeee light,dark,system')
  })
})

describe('the types', () => {
  it('limit setTheme to the names of the themes and system', () => {
    const useCheck = () => {
      const [current, setTheme, names] = useSelectTheme<typeof themes>()
      expectTypeOf(current.value).toEqualTypeOf<'light' | 'dark' | 'system' | undefined>()
      expectTypeOf(names.value).toEqualTypeOf<readonly ('light' | 'dark' | 'system')[]>()
      setTheme('system')
      // @ts-expect-error a name that is not in themes
      setTheme('contrast')
    }
    expect(useCheck).toBeTypeOf('function')
  })
})
