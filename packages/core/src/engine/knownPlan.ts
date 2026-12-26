import type { Cache } from '../cache'
import { isStyleFunction } from '../sheet'
import { readSharedState } from '../state'
import type { StyleObject } from '../style'
import { hashString } from '../text'
import type { StyleInput, StylerOptions } from '../types'

/** What a build worked out about a styled component, so that the browser does not: its base class and where the styles that read props start. */
export interface KnownPlan {
  /** Says which engine, and which theme when the base reads it, the plan was made for (`createPlanStamp`). */
  readonly stamp: string
  /** The classes in front of the props class: the base is the last; before it, the class of a static component it wraps. */
  readonly leading: string
  /** The index in the style list of the first style that reads props; undefined when none does. */
  readonly propsFrom?: number
}

/** The options of a styler with the plan of a build, which no option of an app is. */
export interface PlannedOptions extends StylerOptions {
  readonly knownPlan?: KnownPlan
}

/** The styles of `list` that make the base of a plan, and whether one of them reads the theme. */
export function readPlanBase(list: readonly StyleInput[], propsFrom: number | undefined) {
  const styles = list.slice(0, propsFrom)
  return { styles, isThemed: styles.some(isStyleFunction) }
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

/** The classes that the CSS files of a build hold, for each cache that was told of them: by its `registered`, which the views of a cache share. */
function readCompiled(): WeakMap<object, Set<string>> {
  return readSharedState('core.compiled-classes@1', () => new WeakMap<object, Set<string>>())
}

/** Tells `cache` that CSS files of the page hold the rules of `classes`: it writes none for them. */
export function markCompiled(cache: Cache, classes: readonly string[]): void {
  const { registered } = cache
  const known = readCompiled().get(registered) ?? new Set()
  readCompiled().set(registered, known)
  for (const className of classes) {
    known.add(className)
    cache.insertOnce(className, [])
  }
}

/** Whether `cache` was told that the CSS files hold every one of `classes`. */
export function isCompiled(cache: Cache, classes: readonly string[]): boolean {
  const known = readCompiled().get(cache.registered)
  return known !== undefined && classes.every((className) => known.has(className))
}

/**
 * Registers the compiled class `className` in `cache` with a style that is made when something first reads
 * it: `make` makes the class as the engine does without a plan, which registers its real style.
 */
export function registerLater(cache: Cache, className: string, make: () => string): void {
  const registered = cache.registered as Map<string, StyleObject>
  if (registered.has(className)) return
  let isMade = false
  const fill = (style: StyleObject): StyleObject => {
    if (isMade) return style
    isMade = true
    // Out of the way, so that the class is registered as one that is made for the first time.
    registered.delete(className)
    Object.assign(style, registered.get(make()))
    // The styles make another class than the build found: this one still has to be one of the cache.
    if (!registered.has(className)) registered.set(className, later)
    return style
  }
  const later = new Proxy<StyleObject>(
    {},
    {
      get: (style, key) => Reflect.get(fill(style), key),
      has: (style, key) => Reflect.has(fill(style), key),
      ownKeys: (style) => Reflect.ownKeys(fill(style)),
      getOwnPropertyDescriptor: (style, key) => Reflect.getOwnPropertyDescriptor(fill(style), key),
    }
  )
  registered.set(className, later)
}
