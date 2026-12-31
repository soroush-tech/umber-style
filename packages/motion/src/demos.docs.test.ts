// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { act, fireEvent, render } from '@testing-library/react'
import { createElement, type FunctionComponent } from 'react'
import { createApp, type Component } from 'vue'

// Every live demo of a .demo.mdx page runs: it renders, takes a click on each of its buttons, and
// leaves. vitest.config.ts gives the `live` block of a page as a module.

const folder = import.meta.dirname
const pages = readdirSync(folder).filter((file) => file.endsWith('.demo.mdx'))
const source = (page: string) => readFileSync(`${folder}/${page}`, 'utf8')
const demos = pages.filter((page) => /^```tsx? live$/m.test(source(page)))

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  vi.stubGlobal('IntersectionObserver', Observer)
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }))
})
afterAll(() => vi.unstubAllGlobals())

describe('the live demos', () => {
  it('are on every demo page but the one of React Native', () => {
    expect(pages.filter((page) => !demos.includes(page))).toEqual(['react-native.demo.mdx'])
  })

  it.each(demos)('%s runs', async (page) => {
    const errors = vi.spyOn(console, 'error')
    const warnings = vi.spyOn(console, 'warn')
    const { default: demo } = (await import(/* @vite-ignore */ `./${page}?live`)) as {
      default: unknown
    }
    let container: HTMLElement
    let leave: () => void
    if (source(page).includes("from 'vue'")) {
      container = document.body.appendChild(document.createElement('div'))
      const app = createApp(demo as Component)
      app.mount(container)
      leave = () => {
        app.unmount()
        container.remove()
      }
    } else {
      const view = render(createElement(demo as FunctionComponent))
      container = view.container
      leave = view.unmount
    }
    expect(container.innerHTML).not.toBe('')
    for (const button of container.querySelectorAll('button')) {
      await act(async () => void fireEvent.click(button))
    }
    leave()
    expect(errors).not.toHaveBeenCalled()
    expect(warnings).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })

  it('write no style attribute on an element of their own', () => {
    for (const page of demos) expect(source(page)).not.toMatch(/<[a-z][^>]*\sstyle=/)
  })
})
