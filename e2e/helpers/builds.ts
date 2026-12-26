import type { Page } from '@playwright/test'

// Compares an app built with the plugin of `@umber-style/vite-react` with the same app built without it.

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

/** What `readElements` gives for the page at rest, and then with the pointer over each element that has a hover rule. */
export async function readStates(page: Page): Promise<ElementStyles[]> {
  const states = [await readElements(page)]
  for (const target of await page.locator('main [data-hover]').all()) {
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
