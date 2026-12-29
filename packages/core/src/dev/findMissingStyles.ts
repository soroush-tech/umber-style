import type { PageElement, PageParent } from '../domTypes'
import { readName } from '../text'

/** What `findMissingStyles` can find. */
export type StyleProblemKind =
  | 'class-without-rule'
  | 'variable-without-value'
  | 'root-without-theme'

/** One thing the page lacks. */
export interface StyleProblem {
  /** What is missing: a rule for a class, a value for a variable, or a theme for a rule of the root. */
  kind: StyleProblemKind
  /** The class, or the variable. */
  name: string
  /** A short description of the element: `tag[test id or id]`. */
  element: string
  /** What is wrong, in a sentence. */
  message: string
  /** What makes two problems the same one: the kind and the name, and for a variable the rule that uses it. */
  key: string
}

/** What `findMissingStyles` is told about the page it checks. */
export interface FindMissingStylesOptions {
  /** The prefix of the engine. Default: the one the style elements of the page say. */
  prefix?: string
  /**
   * The elements to look at, instead of `root` and everything under it: the ones that changed since the
   * last look. Each is checked as a whole element (its classes and its variables); what is under it is
   * not added. Default: `root` and every element under it.
   */
  elements?: Iterable<PageElement>
}

const STATE_PATTERN = /:(hover|focus|active|focus-visible|focus-within)\b/
/** A selector that names the root element or the body: `html`, `body` or `:root` as a whole word. */
const ROOT_PATTERN = /(?:^|[\s>+~(,])(?:html|body)(?![\w-])|:root(?![\w-])/
/** The prefix named by the first style element of an engine in `page`, or undefined. */
function findPrefix(page: Document): string | undefined {
  const element = page.querySelector<HTMLElement>('style[data-style], style[data-precedence]')
  return element?.dataset.style ?? element?.dataset.precedence
}

/** Whether `rule` is a style rule. A rule of another document (an iframe's) is not an instance of this window's `CSSStyleRule`, so the name of its class is read instead. */
function isStyleRule(rule: CSSRule): rule is CSSStyleRule {
  return rule.constructor.name === 'CSSStyleRule'
}

/** The style rules under `list`, groups included. */
function collectStyleRules(list: CSSRuleList, found: CSSStyleRule[]): CSSStyleRule[] {
  for (const rule of list) {
    if (isStyleRule(rule)) found.push(rule)
    else if ('cssRules' in rule) collectStyleRules((rule as CSSGroupingRule).cssRules, found)
  }
  return found
}

/** The classes that start with `start` in `selector`. */
export function readClassNames(selector: string, start: string): string[] {
  const names: string[] = []
  let from = selector.indexOf(`.${start}`)
  while (from !== -1) {
    const [name, end] = readName(selector, from + 1)
    names.push(name)
    from = selector.indexOf(`.${start}`, end)
  }
  return names
}

/** The variables that `text` refers to without a fallback: `var(--prefix-x)`. */
function readBareVariables(text: string, start: string): string[] {
  const names: string[] = []
  let from = text.indexOf('var(')
  while (from !== -1) {
    const begin = from + 4
    if (text.startsWith(start, begin)) {
      const [name, end] = readName(text, begin)
      if (text[end] === ')') names.push(name)
    }
    from = text.indexOf('var(', begin)
  }
  return names
}

/** A short name of `element` for a message. */
function describe(element: Element): string {
  const label = element.attributes.getNamedItem('data-testid')?.value ?? element.id
  return `${element.tagName.toLowerCase()}[${label}]`
}

/** Whether `element` matches the selector of `rule`; a selector the browser cannot parse matches nothing. */
function isMatched(element: Element, rule: CSSStyleRule): boolean {
  try {
    return element.matches(rule.selectorText)
  } catch {
    return false
  }
}

/** The style elements of the engine of `prefix` in `page`: its own, the ones React hoists and those of `data-umber`. */
function listStyleElements(page: Document, prefix: string): NodeListOf<HTMLStyleElement> {
  return page.querySelectorAll<HTMLStyleElement>(
    `style[data-style="${prefix}"], style[data-precedence="${prefix}"], style[data-umber~="${prefix}"], style[data-umber~="${prefix}-global"]`
  )
}

/** Whether a rule of the engine in `page` names the class `name` now. */
function isNamedNow(page: Document, prefix: string, name: string): boolean {
  return [...listStyleElements(page, prefix)].some(
    (element) =>
      element.sheet !== null &&
      collectStyleRules(element.sheet.cssRules, []).some((rule) =>
        readClassNames(rule.selectorText, `${prefix}-`).includes(name)
      )
  )
}

/** How many rules are read (their text, their variables, their class names) before a set-up step ends. */
const RULES_PER_STEP = 200

/** What one rule of the engine is kept as: the rule, the variables it uses without a fallback, and whether its selector is a state. */
interface EngineRule {
  rule: CSSStyleRule
  variables: string[]
  isState: boolean
}

/**
 * The rules of the engine's style elements in `page` (those of `data-umber` too), each with the variables
 * it uses without a fallback, one step at a time: the generator yields an empty list after each style
 * sheet is listed and after each `RULES_PER_STEP` rules are read, so a caller can stop between two steps. The rules are
 * pushed to `rules`, and the classes they name to `named`.
 */
function* collectRules(
  page: Document,
  prefix: string,
  rules: EngineRule[],
  named: Set<string>
): Generator<StyleProblem[], void, undefined> {
  for (const element of listStyleElements(page, prefix)) {
    if (!element.sheet) continue
    const found = collectStyleRules(element.sheet.cssRules, [])
    yield []
    for (let from = 0; from < found.length; from += RULES_PER_STEP) {
      for (const rule of found.slice(from, from + RULES_PER_STEP)) {
        for (const name of readClassNames(rule.selectorText, `${prefix}-`)) named.add(name)
        rules.push({
          rule,
          variables: readBareVariables(rule.cssText, `--${prefix}-`),
          isState: STATE_PATTERN.test(rule.selectorText),
        })
      }
      yield []
    }
  }
}

/** What the warning of a class that no rule names adds: a class name passed as text, from a server component to a client one, carries no rule. */
const CLASS_NAME_FIX =
  ': if it is the class of a sheet entry passed as text (String(entry), entry.className), use the entry itself where the style is used, importing its sheet there: a class name carries no rule'

/** The classes of the engine on the element called `label` that no rule names. */
function findClassProblems(
  label: string,
  classes: readonly string[],
  isNamed: (name: string) => boolean,
  problems: StyleProblem[]
): void {
  for (const name of classes) {
    if (isNamed(name)) continue
    const message = `${label} has the class ${name}, which no rule names${CLASS_NAME_FIX}`
    problems.push({
      kind: 'class-without-rule',
      name,
      element: label,
      message,
      key: `class:${name}`,
    })
  }
}

/** The variables used by a rule that matches `element` and that have no value on it. */
function findVariableProblems(
  element: Element,
  label: string,
  rules: readonly EngineRule[],
  problems: StyleProblem[]
): void {
  const computed = getComputedStyle(element)
  for (const { rule, variables, isState } of rules) {
    if (variables.length === 0 || isState || !isMatched(element, rule)) continue
    const { selectorText } = rule
    for (const name of variables) {
      if (computed.getPropertyValue(name).trim() !== '') continue
      const message = `${label} has no value for ${name}, which ${selectorText} uses`
      const key = `variable:${name}:${selectorText}`
      problems.push({ kind: 'variable-without-value', name, element: label, message, key })
    }
  }
}

/**
 * The global rules (rules that name no class of the engine) for `html`, `body` or `:root` that match
 * `element`, `<html>` or `<body>` without a class of the engine, and use variables that have no value
 * on it: one problem for each rule, with all of those variables. A variable is declared on the element
 * that carries a theme class and below it, so a rule for `html` or `body` sees the variables of a theme
 * only when they are declared on `:root` (what the outermost provider does) or the theme class is on
 * `<html>`; then there is no problem.
 */
function findRootProblems(
  element: Element,
  label: string,
  rules: readonly EngineRule[],
  start: string,
  problems: StyleProblem[]
): void {
  const computed = getComputedStyle(element)
  for (const { rule, variables, isState } of rules) {
    const selector = rule.selectorText
    const isGlobal = readClassNames(selector, start).length === 0 && ROOT_PATTERN.test(selector)
    if (variables.length === 0 || isState || !isGlobal || !isMatched(element, rule)) continue
    const missing = variables.filter((name) => computed.getPropertyValue(name).trim() === '')
    if (missing.length === 0) continue
    const message = `${label} has no value for ${missing.join(', ')}, which the global rule ${selector} uses: a rule for html or body sees the variables of a theme declared on :root (the outermost provider) or on <html> (its theme class)`
    problems.push({
      kind: 'root-without-theme',
      name: missing[0],
      element: label,
      message,
      key: `root:${selector}`,
    })
  }
}

/**
 * Looks at a page that an engine styled, and lists what is missing. For each element under `root`
 * (the document by default; the style elements are read in the document of `root`): every class of the engine on it is named by at least one rule of the
 * engine's style elements (its own, and the ones React hoists), and every variable of the engine that
 * a rule matching the element uses, without a fallback, has a value on the element. The classes that
 * are markers (`<prefix>-boundary`, `<prefix>-scheme-light` and `-dark`) have no rule of their own and
 * are left out, and so is `<prefix>-theme-0`, the theme class of a theme that declares nothing, which has
 * no rule by design; and so are the rules for `:hover`, `:focus` and the like. `<html>` and `<body>` without
 * a class of the engine are checked for the global rules that name them (see `root-without-theme`). An
 * empty list means nothing is missing. Where there is no document, or no style element of an engine,
 * the list is empty.
 */
export function findMissingStyles(
  root?: PageParent,
  options: FindMissingStylesOptions = {}
): StyleProblem[] {
  const problems: StyleProblem[] = []
  for (const found of scanMissingStyles(root, options)) problems.push(...found)
  return problems
}

/**
 * `findMissingStyles` one element at a time: the generator yields the problems of each element, so a
 * caller can stop between two elements and go on later (the page check does, in slices of idle time).
 * The rules are read once, in steps (`collectRules`) that each yield an empty list, so the first slice
 * of a run does not hold the page for the whole set-up.
 */
export function* scanMissingStyles(
  root?: PageParent,
  options: FindMissingStylesOptions = {}
): Generator<StyleProblem[], void, undefined> {
  if (typeof document === 'undefined') return
  const scope = root ?? document
  // A document has no owner document: it is its own.
  const page = (scope as Node).ownerDocument ?? (scope as Document)
  const prefix = options.prefix ?? findPrefix(page)
  if (prefix === undefined) return
  const rules: EngineRule[] = []
  const named = new Set<string>()
  yield* collectRules(page, prefix, rules, named)
  // The page can change between two steps (a navigation in the browser), so the class of an element can
  // be one whose rule was written after the rules were read: a class they do not name is looked for again
  // in the rules of the page, once for each name.
  const unnamed = new Set<string>()
  const isNamed = (name: string): boolean => {
    if (named.has(name)) return true
    if (unnamed.has(name)) return false
    const isFound = isNamedNow(page, prefix, name)
    const seen = isFound ? named : unnamed
    seen.add(name)
    return isFound
  }
  const markers = new Set([
    `${prefix}-boundary`,
    `${prefix}-scheme-light`,
    `${prefix}-scheme-dark`,
    `${prefix}-theme-0`,
  ])
  const elements = options.elements ?? [
    ...((scope as Node).nodeType === 1 ? [scope as Element] : []),
    ...scope.querySelectorAll('*'),
  ]
  // A run in slices can reach an element after the page dropped it: a detached element has no computed
  // style, so every variable would look missing. It is skipped, when the scope itself is in the page.
  const isScopeAttached = (scope as Node).isConnected
  for (const element of elements) {
    if (isScopeAttached && !element.isConnected) {
      yield []
      continue
    }
    const problems: StyleProblem[] = []
    const classes = [...element.classList].filter(
      (name) => name.startsWith(`${prefix}-`) && !markers.has(name)
    )
    if (classes.length > 0) {
      const label = describe(element)
      findClassProblems(label, classes, isNamed, problems)
      findVariableProblems(element, label, rules, problems)
    } else if (element === page.documentElement || element === page.body) {
      findRootProblems(element, describe(element), rules, `${prefix}-`, problems)
    }
    yield problems
  }
}
