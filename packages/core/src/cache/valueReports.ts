import { readEntryStyle, type GlobalStyleObject } from '../sheet'
import type { StyleObject } from '../style'
import { findInvalidValues, findNestedComposing, findUnknownSchemeKeys } from './findInvalidValues'

type Warn = (key: string, message: string) => void

const NAN_HINT =
  ' A NaN often comes from arithmetic on a token in a style function (theme.space[2] * 2), where the token is a reference such as var(--x), not a number: use multiply() or calc(), give the token a raw or inline mode (modes), or read the real value from useTheme().'

/** Warns about each value of `style` that no CSS property takes, each `@scheme` key that names no scheme, and each composing value below the top level, named by `owner`. */
export function reportValues(warn: Warn, owner: string, style: StyleObject): void {
  for (const { key, kind } of findInvalidValues(style)) {
    // NaN is what arithmetic on a token gives in a style function, where the token is a reference.
    const hint = kind === 'NaN' ? NAN_HINT : ''
    const message = `${owner} declares "${key}" as ${kind}, which is never a CSS value: give a string or a number.${hint}`
    warn(message, message)
  }
  for (const key of findNestedComposing(style)) {
    const message = `${owner} has a composing value under "${key}" in a nested rule, where it is not composed: put it at the top level of the style.`
    warn(message, message)
  }
  for (const key of findUnknownSchemeKeys(style)) {
    const message = `${owner} has the key "${key}": a color scheme is light or dark, so it is written as an at-rule that the browser does not know, and drops. Use whenScheme('light') or whenScheme('dark').`
    warn(message, message)
  }
}

/** With the development checks, what tells about a value given to `css` that is not a style, for a class labelled `label`. */
export function createLeftOutReporter(warn: Warn | undefined, label: string | undefined) {
  if (warn === undefined) return undefined
  const owner = label ? ` for "${label}"` : ''
  return (value: unknown): void => {
    const shown = typeof value === 'function' ? 'a function' : String(value)
    const message = `css() was given ${shown}${owner}, which is not a style: it is left out. Give a style object, a css() value, a class name, or a list of them.`
    warn(message, message)
  }
}

/** Warns about the values of global styles that no CSS property takes, named by the key they are under (as the browser check names a global rule). */
export function reportGlobalValues(warn: Warn, styles: GlobalStyleObject): void {
  for (const [key, value] of Object.entries(styles)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      const style = readEntryStyle(item, 'globalStyles') as StyleObject | null | undefined | false
      if (style) reportValues(warn, `the global rule ${key}`, style)
    }
  }
}
