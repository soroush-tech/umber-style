// Runs the live demos of one folder, for the tests of the packages that have them. See runDemos.md.
// `vi` is the global of the test run that calls it.
import { readdirSync, readFileSync } from 'node:fs'
import { act, fireEvent, render } from '@testing-library/react'
import { createElement, type FunctionComponent } from 'react'
import { createApp, type Component } from 'vue'

const ignore = () => {}

class Observer {
  observe = ignore
  unobserve = ignore
  disconnect = ignore
}

const readPage = (folder: string, page: string) => readFileSync(`${folder}/${page}`, 'utf8')

/** The `.demo.mdx` pages of `folder`, in order: those with a live demo, and those with none. */
export function readDemoPages(folder: string): { live: string[]; still: string[] } {
  const pages = readdirSync(folder)
    .filter((file) => file.endsWith('.demo.mdx'))
    .sort((a, b) => a.localeCompare(b))
  const isLive = (page: string) => /^```tsx? live\r?$/m.test(readPage(folder, page))
  return { live: pages.filter(isLive), still: pages.filter((page) => !isLive(page)) }
}

/** Puts a demo, of React or of Vue, on the page. */
function show(demo: unknown, isVue: boolean): { container: Element; leave: () => void } {
  if (!isVue) {
    const { container, unmount } = render(createElement(demo as FunctionComponent))
    return { container, leave: unmount }
  }
  const container = document.body.appendChild(document.createElement('div'))
  const app = createApp(demo as Component)
  app.mount(container)
  return {
    container,
    leave: () => {
      app.unmount()
      container.remove()
    },
  }
}

/**
 * Runs the live demo of `page`: it renders, takes a click on each of its buttons and leaves. Returns
 * what is wrong, an empty list for a good demo: nothing rendered, each error and warning that was
 * logged, and a style attribute in its source. The test that calls it needs a DOM, and the
 * `liveDemos(folder)` plugin in its vitest config.
 */
export async function runDemo(folder: string, page: string): Promise<string[]> {
  const problems: string[] = []
  const log = (...parts: unknown[]) => {
    problems.push(`logged: ${parts.join(' ')}`)
  }
  vi.spyOn(console, 'error').mockImplementation(log)
  vi.spyOn(console, 'warn').mockImplementation(log)
  vi.stubGlobal('IntersectionObserver', Observer)
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: ignore,
    removeEventListener: ignore,
  }))
  const source = readPage(folder, page)
  const module = (await import(/* @vite-ignore */ `./${page}?live`)) as { default: unknown }
  const { container, leave } = show(module.default, source.includes("from 'vue'"))
  if (container.innerHTML === '') problems.push('nothing rendered')
  for (const button of container.querySelectorAll('button')) {
    await act(() => {
      fireEvent.click(button)
      return Promise.resolve()
    })
  }
  leave()
  if (/<[a-z][^>]*\sstyle=/.test(source)) problems.push('a style attribute')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  return problems
}
