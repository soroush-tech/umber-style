import { readClassNames, scanMissingStyles } from './findMissingStyles'
import { findBrowserSupports, findUnsupportedDeclarations } from './findUnsupportedDeclarations'

/** `process` where there is one: the type is declared here so that the core needs no type package for it. */
declare const process: { env: { NODE_ENV?: string } }

/** How long a check waits after the first insertion of a burst, in milliseconds: rules arrive in bursts while a page renders. */
const CHECK_DELAY = 250

/** The least time between the starts of two runs of a page check, in milliseconds: a page that writes rules all the time is checked at most this often. */
const MIN_INTERVAL = 2000

/** How long a slice of a run may take where the browser gives no idle deadline, in milliseconds. */
const SLICE_BUDGET = 8

/** How long a run waits for an idle period before it takes a slice anyway, in milliseconds. */
const IDLE_TIMEOUT = 1000

/** Whether time is left in a slice that began now and lasts `SLICE_BUDGET`. */
function withinBudget(): () => boolean {
  const end = performance.now() + SLICE_BUDGET
  return () => performance.now() < end
}

/**
 * Calls `step` once the page is idle (`requestIdleCallback`, with the time its deadline leaves), or in
 * a timer where there is no such function; `step` takes what tells whether its slice has time left.
 */
function later(step: (hasTime: () => boolean) => void): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(
      (deadline) => step(deadline.didTimeout ? withinBudget() : () => deadline.timeRemaining() > 1),
      { timeout: IDLE_TIMEOUT }
    )
  } else {
    setTimeout(() => step(withinBudget()), 0)
  }
}

/** Whether this is a development build: `process.env.NODE_ENV` is `development`. Where `process` does not exist (a browser, no bundler) it is not. */
export function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV === 'development'
  } catch {
    return false
  }
}

/** Whether this is a production build: `process.env.NODE_ENV` is `production`. Where `process` does not exist (a browser, no bundler) it is taken as one. */
export function isProduction(): boolean {
  try {
    return process.env.NODE_ENV === 'production'
  } catch {
    return true
  }
}

// The options objects warned about for `hasRuleText`: an object that is passed on is warned about once.
const renamedWarned = new WeakSet<object>()

/**
 * In development, warns once about `options` when it still has `hasRuleText`, which was renamed to
 * `speedy` with the opposite meaning: what to write instead, and that the value given is not read.
 */
export function warnRenamedOption(prefix: string, options: object): void {
  const { hasRuleText } = options as { hasRuleText?: unknown }
  if (hasRuleText === undefined || renamedWarned.has(options)) return
  // What `isDevelopment()` reads is written out in front of it, so that a bundler that writes in
  // production for `process.env.NODE_ENV` drops the branch and its text (see `devChecks.md`).
  if (
    typeof process === 'object' &&
    process.env != null &&
    process.env.NODE_ENV !== 'production' &&
    isDevelopment()
  ) {
    renamedWarned.add(options)
    // The option was a boolean: what was given is read as one, and so is what to write instead.
    const given = hasRuleText ? 'true' : 'false'
    const instead = hasRuleText ? 'speedy: false' : 'speedy: true'
    console.warn(
      `[${prefix}] The option hasRuleText was renamed to speedy, with the opposite meaning: hasRuleText: ${given} is not read, and the default applies. Write ${instead} instead.`
    )
  }
}

/** A function that warns `message` with the prefix in front, once for each `key`: the same problem is never warned about twice. */
export function createWarner(prefix: string): (key: string, message: string) => void {
  const warned = new Set<string>()
  return (key, message) => {
    if (warned.has(key)) return
    warned.add(key)
    console.warn(`[${prefix}] ${message}`)
  }
}

/**
 * A function that reports, with `console.error`, a marked value that no plugin reads (so nothing is written
 * for it, and it has no handler that writes it), once for each property of each rule: the property and
 * the mark.
 */
export function createUnreadReporter(
  prefix: string
): (property: string, mark: string, selector: string) => void {
  const reported = new Set<string>()
  return (property, mark, selector) => {
    const key = `${selector} ${property} ${mark}`
    if (reported.has(key)) return
    reported.add(key)
    console.error(
      `[${prefix}] "${property}" in ${selector} is a "${mark}" value that no plugin reads, so nothing is written for it. No plugin in configure({ plugins }) reads it.`
    )
  }
}

/** What tells the label of a class, for a message: the label of the style a cache made it from. */
export type LabelReader = (className: string) => string

/** The function that asks for a check of a page: the rules just written, with what tells the labels of their classes. */
export type PageCheck = (rules: readonly string[] | undefined, readLabel: LabelReader) => void

/**
 * The check of `page` for `prefix`, which any number of callers can ask for: it runs once, `delay`
 * after the first call of a burst and never sooner than `interval` after the last run began, and warns
 * once for each problem (never again for the same one). The first run looks at the whole page; the next
 * ones only at what changed since (the elements added or whose class changed, with what is under them,
 * and the elements of the classes whose rules were written), where `MutationObserver` exists. A run is
 * taken in slices of idle time, so it never holds the page for long. The rules given to it are asked
 * about in the same run: a declaration that the browser
 * does not support (`findUnsupportedDeclarations`) is warned about once for each message, the class named
 * with the label that the reader given with its rules tells. Where the browser cannot be asked (no
 * `CSS.supports`, or jsdom) the rules are not kept.
 */
export function createPageCheck(
  prefix: string,
  delay = CHECK_DELAY,
  page: Document = document,
  interval = MIN_INTERVAL
): PageCheck {
  const supports = findBrowserSupports()
  // The rules written since the last run, by the reader of their labels, in the order they came.
  const written = new Map<LabelReader, string[]>()
  // What changed in the page since the last run: the elements added or whose class changed (each one
  // with what is under it), and the classes of the rules written.
  const changed = new Set<Element>()
  const inserted = new Set<string>()
  const start = `${prefix}-`
  let observer: MutationObserver | undefined
  let isFirst = true
  let isWatched = false
  let isRunning = false
  let isAsked = false
  let lastRun = Number.NEGATIVE_INFINITY
  let timer: ReturnType<typeof setTimeout> | undefined
  const warn = createWarner(prefix)

  const note = (records: readonly MutationRecord[]): void => {
    for (const record of records) {
      if (record.type === 'attributes') changed.add(record.target as Element)
      for (const node of record.addedNodes) if (node.nodeType === 1) changed.add(node as Element)
    }
  }
  const watch = (): void => {
    if (typeof MutationObserver !== 'function') return
    observer = new MutationObserver(note)
    observer.observe(page.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    })
  }
  /** The elements to look at in a run after the first: the changed ones and what is under them, the elements of the classes written, and `<html>` and `<body>`. */
  const collect = (): Element[] => {
    // A document being written has no body yet.
    const found = new Set<Element>([page.documentElement, page.body].filter(Boolean))
    for (const element of changed) {
      if (!element.isConnected) continue
      found.add(element)
      for (const below of element.querySelectorAll('*')) found.add(below)
    }
    for (const name of inserted)
      for (const element of page.getElementsByClassName(name)) found.add(element)
    return [...found]
  }
  const arm = (): void => {
    timer = setTimeout(run, Math.max(delay, lastRun + interval - performance.now()))
  }
  const finish = (batch: Map<LabelReader, string[]>): void => {
    if (supports) {
      for (const [readLabel, rules] of batch) {
        for (const message of findUnsupportedDeclarations(rules, prefix, supports, readLabel)) {
          warn(`declaration:${message}`, message)
        }
      }
    }
    isRunning = false
    if (isAsked) {
      isAsked = false
      arm()
    }
  }
  const run = (): void => {
    timer = undefined
    isRunning = true
    lastRun = performance.now()
    if (observer) note(observer.takeRecords())
    const batch = new Map(written)
    written.clear()
    const elements = isFirst || !observer ? undefined : collect()
    isFirst = false
    changed.clear()
    inserted.clear()
    const scan = scanMissingStyles(page, { prefix, elements })
    // After a slice that found no time for a unit, every slice takes one unit whatever its deadline says
    // until one has time again, so that a page that is always busy (a deadline that is always out) still
    // gets there.
    let isStarved = false
    const step = (hasTime: () => boolean): void => {
      // The time is asked before each unit of work (a set-up step, an element), so a slice whose
      // deadline is out starts nothing and asks for the next one: it exceeds its time by one unit
      // at most.
      const hadTime = hasTime()
      for (let go = hadTime || isStarved; go; go = hasTime()) {
        const next = scan.next()
        if (next.done) {
          finish(batch)
          return
        }
        for (const problem of next.value) warn(problem.key, problem.message)
      }
      isStarved = !hadTime
      later(step)
    }
    // The timer that started this run is already a task of its own: where there is no idle callback, the first slice runs in it.
    if (typeof requestIdleCallback === 'function') later(step)
    else step(withinBudget())
  }
  return (rules, readLabel) => {
    if (!isWatched) {
      isWatched = true
      watch()
    }
    if (rules) {
      for (const rule of rules) for (const name of readClassNames(rule, start)) inserted.add(name)
      if (supports) {
        const kept = written.get(readLabel) ?? []
        kept.push(...rules)
        written.set(readLabel, kept)
      }
    }
    if (isRunning) isAsked = true
    else if (timer === undefined) arm()
  }
}

/**
 * The function that asks for a check of `page` (the document by default), a check of its own
 * (`createPageCheck`) whose classes are named with `readLabel`.
 */
export function createDevChecker(
  prefix: string,
  delay = CHECK_DELAY,
  page: Document = document,
  readLabel: LabelReader = () => '',
  interval = MIN_INTERVAL
): (rules?: readonly string[]) => void {
  const check = createPageCheck(prefix, delay, page, interval)
  return (rules) => check(rules, readLabel)
}
