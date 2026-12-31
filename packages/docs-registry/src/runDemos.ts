// The tests of the live demos of one folder, shared by the packages that have them. See runDemos.md.
// `describe`, `it`, `expect` and `vi` are the globals of the test run that calls it.
import { readdirSync, readFileSync } from 'node:fs'
import { act, fireEvent, render } from '@testing-library/react'
import { createElement, type FunctionComponent } from 'react'
import { createApp, type Component } from 'vue'

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}

/**
 * Declares the tests of every `.demo.mdx` page of `folder`: each live demo renders, takes a click on
 * each of its buttons and leaves, with nothing logged, and writes no style attribute of its own.
 * `still` names the pages that have no live demo. The file that calls it needs a DOM, and the
 * `liveDemos(folder)` plugin in its vitest config.
 */
export function runDemos(folder: string, still: readonly string[] = []): void {
  const pages = readdirSync(folder).filter((file) => file.endsWith('.demo.mdx'))
  const source = (page: string) => readFileSync(`${folder}/${page}`, 'utf8')
  const demos = pages.filter((page) => /^```tsx? live\r?$/m.test(source(page)))

  beforeAll(() => {
    vi.stubGlobal('IntersectionObserver', Observer)
    vi.stubGlobal('ResizeObserver', Observer)
    const ignore = () => {}
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: ignore,
      removeEventListener: ignore,
    }))
  })
  afterAll(() => vi.unstubAllGlobals())

  describe('the live demos', () => {
    it('are on every demo page but those that say so', () => {
      expect(pages.filter((page) => !demos.includes(page)).sort()).toEqual([...still].sort())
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
}
