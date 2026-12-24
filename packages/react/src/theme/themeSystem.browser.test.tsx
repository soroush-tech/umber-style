import { type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { commands } from 'vitest/browser'
import { resetForTests } from '@umber-style/core/testing'
import { useSelectTheme } from '../hooks'
import { ThemeScript } from '../script/ThemeScript'
import { createStyle } from '../style/createStyle'

// A switch that goes back to the device's scheme, in a real browser with an emulated preference.

const light = { palette: { text: '#ff0000' } }
const dark = { palette: { text: '#0000ff' } }
const themes = { light, dark }

const RED = 'rgb(255, 0, 0)'
const BLUE = 'rgb(0, 0, 255)'

let count = 0
const roots: Root[] = []

beforeEach(async () => {
  localStorage.clear()
  await commands.emulateScheme('light')
})

afterEach(async () => {
  for (const root of roots.splice(0)) flushSync(() => root.unmount())
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-theme')
  localStorage.clear()
  resetForTests()
  await commands.emulateScheme('light')
})

const color = (testId: string) =>
  getComputedStyle(document.querySelector(`[data-testid="${testId}"]`) as Element).color

/** A provider with a panel of its own, and what `useSelectTheme` and `useTheme` give for each. */
function setup(named?: 'light' | 'dark', prefix = `sy${++count}`) {
  const style = createStyle(light, { prefix })
  const Text = style.styled('p', { name: 'Text' })({ color: style.engine.refs.palette.text })
  const pickers: Record<string, (name: string) => void> = {}
  const Picker = ({ id, switchKey }: { id: string; switchKey?: string }) => {
    const [current, setTheme, names] = useSelectTheme(switchKey)
    pickers[id] = setTheme
    return (
      <output data-testid={`${id}-state`}>
        {`${current ?? 'none'} ${style.useTheme().palette.text} ${names.join()}`}
      </output>
    )
  }
  const App = (): ReactNode => (
    <style.ThemeProvider themes={themes} defaultTheme={named} system>
      <Picker id="page" />
      <Text data-testid="page">page</Text>
      <style.ThemeProvider
        themes={themes}
        defaultTheme={named ?? 'system'}
        switchKey="panel"
        system
      >
        <Picker id="panel" switchKey="panel" />
        <Text data-testid="panel">panel</Text>
      </style.ThemeProvider>
    </style.ThemeProvider>
  )
  return { App, pickers }
}

const state = (id: string) => document.querySelector(`[data-testid="${id}-state"]`)?.textContent

/** Server HTML in the page, with its inline scripts run as the browser runs them while it parses. */
function mountServerHtml(html: string): HTMLElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  host.innerHTML = html
  for (const script of host.querySelectorAll('script')) {
    const fresh = document.createElement('script')
    fresh.textContent = script.textContent
    script.replaceWith(fresh)
  }
  return host
}

describe('a switch that returns to the device in a real browser', () => {
  it('writes no attribute before a choice, and follows the emulated scheme', async () => {
    await commands.emulateScheme('dark')
    mountServerHtml(renderToString(<ThemeScript names={['light', 'dark']} system />))
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    const { App } = setup()
    const host = mountServerHtml(renderToString(<App />))
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    roots.push(hydrateRoot(host, <App />))
    await vi.waitFor(() => expect(state('page')).toBe('system #0000ff light,dark,system'))
    expect(color('page')).toBe(BLUE)
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it.each([
    ['page', 'umber-theme', () => document.documentElement],
    [
      'panel',
      'umber-theme:panel',
      () => document.querySelector('[data-testid="panel"]')?.parentElement as HTMLElement,
    ],
  ])('goes system, light, dark, system on the %s', async (id, key, element) => {
    const { App, pickers } = setup()
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    roots.push(root)
    flushSync(() => root.render(<App />))
    await vi.waitFor(() => expect(state(id)).toBe('system #ff0000 light,dark,system'))
    expect(color(id)).toBe(RED)
    flushSync(() => pickers[id]('light'))
    expect(element().getAttribute('data-theme')).toBe('light')
    await commands.emulateScheme('dark')
    expect(color(id)).toBe(RED)
    flushSync(() => pickers[id]('dark'))
    expect(color(id)).toBe(BLUE)
    expect(localStorage.getItem(key)).toBe('dark')
    await commands.emulateScheme('light')
    expect(color(id)).toBe(BLUE)
    flushSync(() => pickers[id]('system'))
    expect(element().hasAttribute('data-theme')).toBe(false)
    expect(localStorage.getItem(key)).toBeNull()
    expect(color(id)).toBe(RED)
    expect(state(id)).toBe('system #ff0000 light,dark,system')
    await commands.emulateScheme('dark')
    expect(color(id)).toBe(BLUE)
    await vi.waitFor(() => expect(state(id)).toBe('system #0000ff light,dark,system'))
  })
})

describe('system under a named default in a real browser', () => {
  const panel = () => document.querySelector('[data-testid="panel"]')?.parentElement as HTMLElement
  const attributes = () => [
    document.documentElement.getAttribute('data-theme'),
    panel().getAttribute('data-theme'),
  ]

  it('stores system, marks the elements, and the CSS follows the device live and after a reload', async () => {
    const prefix = `syn${++count}`
    const first = setup('dark', prefix)
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    flushSync(() => root.render(<first.App />))
    expect(color('page')).toBe(BLUE)
    expect(color('panel')).toBe(BLUE)
    flushSync(() => {
      first.pickers.page('system')
      first.pickers.panel('system')
    })
    expect(attributes()).toEqual(['system', 'system'])
    expect(localStorage.getItem('umber-theme')).toBe('system')
    for (const [scheme, shown] of [
      ['light', RED],
      ['dark', BLUE],
      ['light', RED],
    ] as const) {
      await commands.emulateScheme(scheme)
      expect(color('page')).toBe(shown)
      expect(color('panel')).toBe(shown)
      expect(attributes()).toEqual(['system', 'system'])
    }

    // The reload: a new page with what is stored, the server's HTML and its scripts.
    flushSync(() => root.unmount())
    container.remove()
    document.documentElement.removeAttribute('data-theme')
    resetForTests()
    mountServerHtml(
      renderToString(<ThemeScript names={['light', 'dark']} defaultTheme="dark" system />)
    )
    // Before anything of React: the marker, which the CSS follows with no script.
    expect(document.documentElement.getAttribute('data-theme')).toBe('system')
    const second = setup('dark', `syn${++count}`)
    const host = mountServerHtml(renderToString(<second.App />))
    expect(panel().getAttribute('data-theme')).toBe('system')
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    roots.push(hydrateRoot(host, <second.App />))
    await vi.waitFor(() => expect(state('page')).toBe('system #ff0000 light,dark,system'))
    await vi.waitFor(() => expect(state('panel')).toBe('system #ff0000 light,dark,system'))
    expect(color('page')).toBe(RED)
    expect(color('panel')).toBe(RED)
    await commands.emulateScheme('dark')
    expect(color('page')).toBe(BLUE)
    expect(color('panel')).toBe(BLUE)
    await vi.waitFor(() => expect(state('page')).toBe('system #0000ff light,dark,system'))
    expect(attributes()).toEqual(['system', 'system'])
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })
})

describe('a set that does not follow the device in a real browser', () => {
  it('always has the attribute, and its choice wins whatever the device', async () => {
    await commands.emulateScheme('dark')
    mountServerHtml(renderToString(<ThemeScript names={['light', 'dark']} />))
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    const style = createStyle(light, { prefix: `syo${++count}` })
    const Text = style.styled('p', { name: 'Text' })({ color: style.engine.refs.palette.text })
    let choose: (name: string) => void = () => {}
    const Picker = () => {
      const [, setTheme, names] = useSelectTheme()
      choose = setTheme
      return <output data-testid="off-state">{names.join()}</output>
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    roots.push(root)
    flushSync(() =>
      root.render(
        <style.ThemeProvider themes={themes}>
          <Picker />
          <Text data-testid="off">off</Text>
        </style.ThemeProvider>
      )
    )
    await vi.waitFor(() => expect(state('off')).toBe('light,dark'))
    expect(color('off')).toBe(RED)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    flushSync(() => choose('dark'))
    await commands.emulateScheme('light')
    expect(color('off')).toBe(BLUE)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })
})
