import { type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { commands } from 'vitest/browser'
import { resetForTests } from '@umber-style/core/testing'
import { at, createStyle } from '../index'

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Sets the color scheme that the page prefers. */
    emulateScheme(scheme: 'light' | 'dark'): Promise<void>
  }
}

const light = { palette: { surface: '#ffffff' } }
const dark = { palette: { surface: '#000000' } }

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

/** A real React render into the real document, with its own engine and four styled elements that each show one condition. */
function setup() {
  const prefix = `tc${++count}`
  const style = createStyle(light, { prefix })
  const { styled, when, whenScheme } = style
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const render = (node: ReactNode) => flushSync(() => root.render(node))
  // The sun and the moon: two icons, one shown by the theme of the nearest switch.
  const Sun = styled('span', { name: 'Sun' })({
    display: 'inline',
    ...at(when('dark'), { display: 'none' }),
  })
  const Moon = styled('span', { name: 'Moon' })({
    display: 'none',
    ...at(when('dark'), { display: 'inline' }),
  })
  const Shadow = styled('p', { name: 'Shadow' })({
    boxShadow: 'none',
    ...at(whenScheme('dark'), { boxShadow: 'rgb(1, 2, 3) 0px 0px 1px 0px' }),
  })
  return { ...style, render, Sun, Moon, Shadow }
}

const SHADOW = 'rgb(1, 2, 3) 0px 0px 1px 0px'
const display = (element: Element) => getComputedStyle(element).display
const shadow = (element: Element) => getComputedStyle(element).boxShadow

/** Firefox before 146 has no `@scope`: the rules are dropped there, as docs/browser-support.md says. */
const hasScope = 'CSSScopeRule' in window

describe('when(name) in a real browser', () => {
  it.skipIf(!hasScope)(
    'shows the sun or the moon by the name on <html>, and the default with no attribute',
    () => {
      const { ThemeProvider, render, Sun, Moon } = setup()
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <Sun>sun</Sun>
          <Moon>moon</Moon>
        </ThemeProvider>
      )
      const [sun, moon] = [...document.querySelectorAll('span')]
      expect([display(sun), display(moon)]).toEqual(['inline', 'none'])
      document.documentElement.setAttribute('data-theme', 'dark')
      expect([display(sun), display(moon)]).toEqual(['none', 'inline'])
      document.documentElement.setAttribute('data-theme', 'light')
      expect([display(sun), display(moon)]).toEqual(['inline', 'none'])
    }
  )

  it('follows the system with no attribute when the default is system, and the attribute after', async () => {
    const { ThemeProvider, render, Sun, Moon } = setup()
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="system">
        <Sun>sun</Sun>
        <Moon>moon</Moon>
      </ThemeProvider>
    )
    const [sun, moon] = [...document.querySelectorAll('span')]
    expect([display(sun), display(moon)]).toEqual(['inline', 'none'])
    await commands.emulateScheme('dark')
    expect([display(sun), display(moon)]).toEqual(['none', 'inline'])
    document.documentElement.setAttribute('data-theme', 'light')
    expect([display(sun), display(moon)]).toEqual(['inline', 'none'])
  })
})

describe('whenScheme() in a page with themes in a real browser', () => {
  it.skipIf(!hasScope)(
    'matches every name of the scheme through the attribute, and not the other one',
    () => {
      const { ThemeProvider, render, Shadow } = setup()
      render(
        <ThemeProvider
          themes={{ light, dark, night: dark }}
          colorSchemes={{ night: 'dark' }}
          defaultTheme="light"
        >
          <Shadow>text</Shadow>
        </ThemeProvider>
      )
      const text = document.querySelector('p') as HTMLElement
      expect(shadow(text)).toBe('none')
      document.documentElement.setAttribute('data-theme', 'dark')
      expect(shadow(text)).toBe(SHADOW)
      document.documentElement.setAttribute('data-theme', 'light')
      expect(shadow(text)).toBe('none')
      document.documentElement.setAttribute('data-theme', 'night')
      expect(shadow(text)).toBe(SHADOW)
    }
  )

  it.skipIf(!hasScope)(
    'does not follow the system preference once the attribute says light',
    async () => {
      const { ThemeProvider, render, Shadow } = setup()
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="system">
          <Shadow>text</Shadow>
        </ThemeProvider>
      )
      const text = document.querySelector('p') as HTMLElement
      await commands.emulateScheme('dark')
      expect(shadow(text)).toBe(SHADOW)
      document.documentElement.setAttribute('data-theme', 'light')
      expect(shadow(text)).toBe('none')
      document.documentElement.setAttribute('data-theme', 'dark')
      expect(shadow(text)).toBe(SHADOW)
    }
  )

  it('does not follow the system preference for a page whose default is a fixed light name', async () => {
    const { ThemeProvider, render, Shadow } = setup()
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <Shadow>text</Shadow>
      </ThemeProvider>
    )
    await commands.emulateScheme('dark')
    expect(shadow(document.querySelector('p') as HTMLElement)).toBe('none')
  })
})

describe('conditions inside a switch area and a follower in a real browser', () => {
  it.skipIf(!hasScope)(
    'follows the area that shows light on a dark page, and the page that shows dark on a light one',
    () => {
      const { ThemeProvider, render, Sun, Moon, Shadow } = setup()
      document.documentElement.setAttribute('data-theme', 'dark')
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <Moon>page moon</Moon>
          <ThemeProvider themes={{ light, dark }} defaultTheme="light" switchKey="area">
            <Sun>area sun</Sun>
            <Moon>area moon</Moon>
            <Shadow>area text</Shadow>
          </ThemeProvider>
          <Shadow>page text</Shadow>
        </ThemeProvider>
      )
      const [pageMoon, areaSun, areaMoon] = [...document.querySelectorAll('span')]
      const [areaText, pageText] = [...document.querySelectorAll('p')]
      expect(display(pageMoon)).toBe('inline')
      expect([display(areaSun), display(areaMoon)]).toEqual(['inline', 'none'])
      expect(shadow(areaText)).toBe('none')
      expect(shadow(pageText)).toBe(SHADOW)
      document.documentElement.setAttribute('data-theme', 'light')
      // The area has its own attribute: the page does not change it.
      expect([display(areaSun), display(areaMoon)]).toEqual(['inline', 'none'])
      expect(shadow(pageText)).toBe('none')
    }
  )

  it.skipIf(!hasScope)(
    'is not stopped by a follower provider in between, in the page or in an area',
    () => {
      const { ThemeProvider, render, Sun, Moon, Shadow } = setup()
      document.documentElement.setAttribute('data-theme', 'dark')
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <ThemeProvider themes={{ light, dark }} defaultTheme="light" as="section">
            <Moon>page moon</Moon>
            <Shadow>page text</Shadow>
          </ThemeProvider>
          <ThemeProvider themes={{ light, dark }} defaultTheme="light" switchKey="area">
            <ThemeProvider themes={{ light, dark }} defaultTheme="light" as="section">
              <Sun>area sun</Sun>
              <Shadow>area text</Shadow>
            </ThemeProvider>
          </ThemeProvider>
        </ThemeProvider>
      )
      const [moon, sun] = [...document.querySelectorAll('span')]
      const [pageText, areaText] = [...document.querySelectorAll('p')]
      expect(display(moon)).toBe('inline')
      expect(shadow(pageText)).toBe(SHADOW)
      expect(display(sun)).toBe('inline')
      expect(shadow(areaText)).toBe('none')
    }
  )
})
