import type { Cache, StyleInput } from '@umber-style/core'
import { hashString } from '@umber-style/core/internal'

/** What the build worked out about a styled component, so that the browser does not: its base class and where the styles that read props start. */
export interface BasePlan {
  /** Says which engine, and which theme when the base reads it, the plan was made for (`createPlanStamp`). */
  readonly stamp: string
  /** The classes in front of the props class: the base is the last; before it, the class of a static component it wraps. */
  readonly leading: string
  /** The index in the style list of the first style that reads props; undefined when none does. */
  readonly propsFrom?: number
}

/** Whether one of the styles of `list` in front of `propsFrom`, which make the base of a plan, reads the theme. */
export function isBaseThemed(list: readonly StyleInput[], propsFrom: number | undefined): boolean {
  return list.slice(0, propsFrom).some((style) => typeof style === 'function')
}

/**
 * The text that is the same for two engines when a base made by one is the base of the other: a hash of the
 * options of the cache and, for a base that reads the theme, of the references that `readRefs` gives.
 * Undefined when there are none, or when they cannot be written as text (a theme that holds itself).
 */
export function createPlanStamp(cache: Cache, readRefs?: () => unknown): string | undefined {
  try {
    return hashString(cache.fingerprint + (readRefs ? JSON.stringify(readRefs()) : ''))
  } catch {
    return undefined
  }
}
