import type { Page } from '@playwright/test'
import { expect } from './test'

// Compares an app built with the plugin of `@umber-style/vite-react` or `@umber-style/vite-vue` with the same
// app built without it.

declare global {
  interface Window {
    /** What has hydrated so far, for the tests to wait for. */
    marks?: string[]
  }
}

/** The class and each computed property of each element, as text, by element and property. */
export type ElementStyles = Record<string, string>

/** The class and every computed property of each element of the app, with the animations at one moment. */
async function readElements(page: Page): Promise<ElementStyles> {
  return page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause()
      animation.currentTime = 500
    }
    const styles: Record<string, string> = {}
    for (const [index, element] of document
      .querySelectorAll('html, body, main, main *')
      .entries()) {
      const text = element.children.length > 0 ? '' : element.textContent
      const key = `${index} ${element.tagName.toLowerCase()} "${text}"`
      styles[`${key} class`] = element.className
      const computed = getComputedStyle(element)
      for (const name of computed) styles[`${key} ${name}`] = computed.getPropertyValue(name)
    }
    return styles
  })
}

/**
 * The lines in which `compiled` differs from `plain`. The compiled build may declare more variables of the
 * theme: those of every class of the CSS files, also of a component that is not on the page.
 */
export function listDifferences(plain: ElementStyles, compiled: ElementStyles): string[] {
  return [...new Set([...Object.keys(plain), ...Object.keys(compiled)])]
    .filter((name) => plain[name] !== compiled[name])
    .filter((name) => name in plain || !/ --umber-[\w-]+$/.test(name))
    .map((name) => `${name}: ${plain[name]}  !=  ${compiled[name]}`)
}

/**
 * What `readElements` gives for the page at rest, and then with the pointer over each element that has a hover
 * rule. `targets` finds those elements: a page whose document keeps a hidden one needs `:visible`.
 */
export async function readStates(
  page: Page,
  targets = 'main [data-hover]'
): Promise<ElementStyles[]> {
  const states = [await readElements(page)]
  for (const target of await page.locator(targets).all()) {
    await target.hover()
    states.push(await readElements(page))
  }
  return states
}

/** The class and animation names that the rules of the CSS files and of the adopted style sheets are for. */
export async function readRuleNames(page: Page) {
  return page.evaluate(() => {
    const listNames = (rules: CSSRuleList): string[] =>
      [...rules].flatMap((rule) => {
        if (rule instanceof CSSKeyframesRule) return [`@keyframes ${rule.name}`]
        if (rule instanceof CSSStyleRule) return rule.selectorText.match(/\.[\w-]+/g) ?? []
        return 'cssRules' in rule ? listNames(rule.cssRules as CSSRuleList) : []
      })
    const files = [...document.styleSheets].filter(({ href }) => href !== null)
    return {
      files: files.map((sheet) => [...new Set(listNames(sheet.cssRules))]),
      adopted: document.adoptedStyleSheets.flatMap((sheet) => listNames(sheet.cssRules)),
      styleElements: document.querySelectorAll('style').length,
    }
  })
}

/**
 * The classes that the HTML at `url` has a rule for in its style elements, before any script, and those that
 * the CSS files it links have one for.
 */
export async function readSentClasses(page: Page, url: string) {
  const listClasses = (css: string) => [...new Set(css.match(/\.umber-[\w-]+(?=[^{}]*{)/g))]
  const read = async (address: string) => (await page.request.get(address)).text()
  const html = await read(url)
  const links = [...html.matchAll(/<link[^>]*href="([^"]+\.css)"/g)].map(([, href]) => href)
  const files = await Promise.all(links.map((href) => read(new URL(href, url).href)))
  const styles = [...html.matchAll(/<style[^>]*>([^<]*)/g)].map(([, css]) => css)
  return { sent: listClasses(styles.join('')), linked: listClasses(files.join('')) }
}

/** A promise, and what fulfils it. */
function createGate() {
  let open = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { opened, open }
}

/** Holds back the scripts of `page` whose path matches `pattern`, until the gate returned is opened. */
export async function holdScripts(page: Page, pattern: RegExp) {
  const gate = createGate()
  await page.route(pattern, async (route) => {
    await gate.opened
    await route.continue()
  })
  return gate
}

/** Waits until `name` has hydrated. */
export const waitForMark = (page: Page, name: string) =>
  page.waitForFunction((wanted) => window.marks?.includes(wanted), name)

/** How many CSS files the page has loaded. */
export const waitForFiles = (page: Page, count: number) =>
  page.waitForFunction(
    (wanted) => [...document.styleSheets].filter(({ href }) => href !== null).length === wanted,
    count
  )

/** The styles of a page at each step of its life. */
export type Steps = Record<string, ElementStyles[]>

/** Expects each step of `compiled` to have the classes and the computed styles of `plain`. */
export function expectSameSteps(compiled: Steps, plain: Steps): void {
  expect(Object.keys(compiled)).toEqual(Object.keys(plain))
  for (const [step, states] of Object.entries(plain)) {
    expect(states.length, 'a state for each element that is hovered').toBeGreaterThan(3)
    const distinct = new Set(states.map((state) => JSON.stringify(state)))
    expect(distinct.size, 'each hover changes a style').toBe(states.length)
    expect(compiled[step]).toHaveLength(states.length)
    const differences = states.map((state, index) => listDifferences(state, compiled[step][index]))
    expect.soft(differences, step).toEqual(states.map(() => []))
  }
}
