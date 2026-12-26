import type { Sheet } from '../cacheTypes'
import { readSharedState } from '../state'
import { readClasses, type StyleFindings } from './scanStyleText'

/** A rule of the `components` layer that a server sent in a style element. */
export interface SentRule {
  /** The text of the rule, with its layer. */
  readonly text: string
  /** The names of the prefix that its selectors have as classes: that of its class, and those of selectors in its style. */
  readonly classes: readonly string[]
}

/** What takes the rules of one style element of a server, in their order. */
export type TakeSentRules = (rules: readonly SentRule[]) => void

// Shared, as the plugin that gives a sheet may have another copy of the core than the cache.
const takers = readSharedState('core.sent-rules@1', () => new WeakMap<Sheet, TakeSentRules>())

/**
 * Has the cache that is made over `sheet` give `take` the rules of the `components` layer that it finds in
 * the style elements of a server: those of the page when the cache is made, and those of each element that
 * arrives later. Called before the cache is made.
 */
export function takeSentRules(sheet: Sheet, take: TakeSentRules): void {
  takers.set(sheet, take)
}

/** What `takeSentRules` was given for `sheet`. */
export function readSentTaker(sheet: Sheet): TakeSentRules | undefined {
  return takers.get(sheet)
}

/** The rules of `found` that are in the `components` layer of `prefix`. */
export function listSentRules(prefix: string, found: StyleFindings): SentRule[] {
  return found.classRules
    .filter(([, text]) => text.startsWith(`@layer ${prefix}-components{`))
    .map(([, text]) => ({ text, classes: readClasses(text, `${prefix}-`) }))
}
