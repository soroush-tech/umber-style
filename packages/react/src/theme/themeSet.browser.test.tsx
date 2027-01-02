import { type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { commands } from 'vitest/browser'
import { resetForTests } from '@umber-style/core/testing'
import { createStyle } from '../style/createStyle'

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Sets the color scheme that the page prefers. */
    emulateScheme(scheme: 'light' | 'dark'): Promise<void>
  }
}

const light = { palette: { text: '#ff0000', surface: '#ffffff' } }
const dark = { palette: { text: '#0000ff', surface: '#000000' } }
const contrast = { palette: { text: '#00ff00', surface: '#111111' } }
const brandDark = { palette: { text: '#ffff00' } }

let count = 0
const roots: Root[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) flushSync(() => root.unmount())
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-theme')
  resetForTests()
  await commands.emulateScheme('light')
})

/** A real React render into the real document, with its own engine, and a counter of the renders of a styled component. */
function setup() {
  const prefix = `ts${++count}`
  const style = createStyle(light, { prefix })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const render = (node: ReactNode) => flushSync(() => root.render(node))
  const counter = { renders: 0 }
  const Text = style.styled('p', { name: 'Text' })(() => {
    counter.renders++
    return { color: style.engine.refs.palette.text }
  })
  const read = (element: Element) =>
    getComputedStyle(element).getPropertyValue(`--${prefix}-palette-text`)
  return { ...style, container, render, Text, read, counter }
}

const RED = 'rgb(255, 0, 0)'
const BLUE = 'rgb(0, 0, 255)'
const GREEN = 'rgb(0, 255, 0)'
const YELLOW = 'rgb(255, 255, 0)'

/** Firefox before 146 has no `@scope`: the rules are dropped there, as docs/browser-support.md says. */
const hasScope = 'CSSScopeRule' in window

describe('the outermost provider with themes in a real browser', () => {
  it('shows the default with no attribute, and switches every element, and color-scheme, with the attribute alone', () => {
    const { ThemeProvider, render, Text, read, counter } = setup()
    render(
      <ThemeProvider themes={{ light, dark, contrast }} defaultTheme="light">
        <Text>text</Text>
      </ThemeProvider>
    )
    const text = document.querySelector('p') as HTMLElement
    expect(getComputedStyle(text).color).toBe(RED)
    const rendered = counter.renders
    document.documentElement.setAttribute('data-theme', 'dark')
    expect(getComputedStyle(text).color).toBe(BLUE)
    expect(read(document.documentElement)).toBe('#0000ff')
    expect(getComputedStyle(document.documentElement).colorScheme).toBe('dark')
    document.documentElement.setAttribute('data-theme', 'contrast')
    expect(getComputedStyle(text).color).toBe(GREEN)
    // A switch changes one attribute: no styled component renders again.
    expect(counter.renders).toBe(rendered)
  })

  it('follows the color scheme of the system for system, until the attribute says otherwise', async () => {
    const { ThemeProvider, render, Text } = setup()
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="system">
        <Text>text</Text>
      </ThemeProvider>
    )
    const text = document.querySelector('p') as HTMLElement
    expect(getComputedStyle(text).color).toBe(RED)
    await commands.emulateScheme('dark')
    expect(getComputedStyle(text).color).toBe(BLUE)
    document.documentElement.setAttribute('data-theme', 'light')
    expect(getComputedStyle(text).color).toBe(RED)
  })

  it('has a theme class on an inner element that still wins over the attribute', () => {
    const { ThemeProvider, themeClass, render, Text } = setup()
    document.documentElement.setAttribute('data-theme', 'dark')
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <div className={themeClass(contrast)}>
          <Text>text</Text>
        </div>
      </ThemeProvider>
    )
    expect(getComputedStyle(document.querySelector('p') as HTMLElement).color).toBe(GREEN)
  })

  it('gives a shadow root the theme of the page', () => {
    const { ThemeProvider, render, read, Text } = setup()
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <Text>text</Text>
      </ThemeProvider>
    )
    const host = document.createElement('div')
    document.body.appendChild(host)
    const inner = document.createElement('p')
    host.attachShadow({ mode: 'open' }).appendChild(inner)
    expect(read(inner)).toBe('#ff0000')
    document.documentElement.setAttribute('data-theme', 'dark')
    expect(read(inner)).toBe('#0000ff')
  })
})

describe('nested providers with themes in a real browser', () => {
  it.skipIf(!hasScope)(
    'follows the page when it has no switchKey, and follows the panel inside one that has',
    () => {
      const { ThemeProvider, render, Text } = setup()
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <div data-testid="follower">
            <ThemeProvider themes={{ light, dark: brandDark }} defaultTheme="light" as="section">
              <Text>follow</Text>
            </ThemeProvider>
          </div>
          <ThemeProvider themes={{ dark: brandDark }} defaultTheme="dark" switchKey="panel">
            <ThemeProvider themes={{ light, dark: brandDark }} defaultTheme="light">
              <Text>fixed</Text>
            </ThemeProvider>
          </ThemeProvider>
        </ThemeProvider>
      )
      const [follow, fixed] = [...document.querySelectorAll('p')]
      expect(getComputedStyle(follow).color).toBe(RED)
      expect(getComputedStyle(fixed).color).toBe(YELLOW)
      document.documentElement.setAttribute('data-theme', 'dark')
      expect(getComputedStyle(follow).color).toBe(YELLOW)
      // Inside the panel, the follower sees the attribute of the panel (dark, its default) before the page's.
      expect(getComputedStyle(fixed).color).toBe(YELLOW)
      document.documentElement.setAttribute('data-theme', 'light')
      expect(getComputedStyle(follow).color).toBe(RED)
      expect(getComputedStyle(fixed).color).toBe(YELLOW)
    }
  )

  it.skipIf(!hasScope)(
    'follows the emulated scheme of a system page with no defaultTheme of its own, before any attribute is set',
    async () => {
      const { ThemeProvider, render, Text } = setup()
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="system">
          <ThemeProvider themes={{ light, dark: brandDark }}>
            <Text>follow</Text>
          </ThemeProvider>
        </ThemeProvider>
      )
      const follow = document.querySelector('p') as HTMLElement
      expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
      expect(getComputedStyle(follow).color).toBe(RED)
      await commands.emulateScheme('dark')
      expect(getComputedStyle(follow).color).toBe(YELLOW)
      document.documentElement.setAttribute('data-theme', 'light')
      expect(getComputedStyle(follow).color).toBe(RED)
    }
  )

  it('has a panel that is the theme of its own name whatever the page shows, with its scheme', () => {
    const { ThemeProvider, render, Text } = setup()
    document.documentElement.setAttribute('data-theme', 'light')
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ light: {}, dark: {} }} defaultTheme="dark" switchKey="panel">
          <Text>panel</Text>
        </ThemeProvider>
      </ThemeProvider>
    )
    const text = document.querySelector('p') as HTMLElement
    expect(getComputedStyle(text).color).toBe(BLUE)
    expect(getComputedStyle(text).colorScheme).toBe('dark')
    document.documentElement.setAttribute('data-theme', 'dark')
    expect(getComputedStyle(text).color).toBe(BLUE)
  })
})
