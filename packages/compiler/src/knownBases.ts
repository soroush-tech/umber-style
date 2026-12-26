import type {
  Cache,
  PluginBase,
  PluginBaseRequest,
  StyleObject,
  StylerOptions,
} from '@umber-style/core'
import { type BasePlan, createPlanStamp, isBaseThemed } from './basePlan'

/** The key of the plan among the options of a component: a symbol, so that no code that lists the options meets it. One for every copy of this file: a server has one for its server components and one for the others, over one engine. */
export const PLAN = Symbol.for('umber-style.plan')

/** The options of a component with the plan of the build (`withPlan`). */
export interface PlannedOptions extends StylerOptions {
  readonly [PLAN]?: BasePlan
}

/** What is known of one cache: the classes that the CSS files hold, and the stamps that a plan must have in it. */
interface KnownCache {
  readonly classes: Set<string>
  /** The stamp of the bases that read no theme. */
  plainStamp: string | undefined
  /** The stamp of the bases that read the theme, for each view. */
  readonly viewStamps: WeakMap<object, { stamp: string | undefined }>
}

/** What tells the caches of a page which classes the CSS files hold, and gives a component its base class from there. */
export interface KnownBases {
  /** Tells `cache` that CSS files of the page hold the rules of `classes`: it writes none for them. */
  mark(cache: Cache, classes: readonly string[]): void
  /**
   * Tells `cache` that a component with one of `classes` in its plan brings the CSS file that holds it. The
   * cache still writes the rules for anything else that has the class.
   */
  link(cache: Cache, classes: readonly string[]): void
  /**
   * The base class that the build found for a component, when it is the one that the engine would make: the
   * engine and what the base reads of the view are those of the build, and the CSS files hold its classes.
   */
  find(request: PluginBaseRequest): PluginBase | undefined
}

/**
 * Registers the compiled class `className` in `cache` with a style that is made when something first reads
 * it: `make` makes the class as the engine does without a plan, which registers its real style.
 */
function registerLater(cache: Cache, className: string, make: () => string): void {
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

/** Makes a `KnownBases` that knows no cache yet. */
export function createKnownBases(): KnownBases {
  // By the `registered` of a cache, which its views share: an engine works over a view of the cache that was marked.
  const caches = new WeakMap<object, KnownCache>()

  /** The stamp that a plan must have in the cache of the request: that of its view when the base reads the theme. */
  const readStamp = (
    known: KnownCache,
    { cache, view, readBaseRefs }: PluginBaseRequest,
    isThemed: boolean
  ): string | undefined => {
    if (!isThemed) {
      known.plainStamp ??= createPlanStamp(cache)
      return known.plainStamp
    }
    // A style that reads the theme is a function, so there is a view.
    const key = view as object
    let made = known.viewStamps.get(key)
    if (made === undefined) {
      // The build knows the base theme alone; a view of other token values is the same view.
      made = { stamp: createPlanStamp(cache, readBaseRefs) }
      known.viewStamps.set(key, made)
    }
    return made.stamp
  }

  const link: KnownBases['link'] = ({ registered }, classes) => {
    const known: KnownCache = caches.get(registered) ?? {
      classes: new Set(),
      plainStamp: undefined,
      viewStamps: new WeakMap(),
    }
    caches.set(registered, known)
    for (const className of classes) known.classes.add(className)
  }

  return {
    link,
    mark(cache, classes) {
      link(cache, classes)
      for (const className of classes) cache.insertOnce(className, [])
    },
    find(request) {
      const { options, cache, styles, makeBase, makeInherited } = request
      const plan = (options as PlannedOptions)[PLAN]
      const known = caches.get(cache.registered)
      if (plan === undefined || known === undefined) return undefined
      const { stamp, leading, propsFrom } = plan
      if (stamp !== readStamp(known, request, isBaseThemed(styles, propsFrom))) return undefined
      const classes = leading.split(' ')
      if (!classes.every((className) => known.classes.has(className))) return undefined
      const baseClass = classes.at(-1) as string
      registerLater(cache, baseClass, () => makeBase(propsFrom))
      if (classes.length > 1) registerLater(cache, classes[0], makeInherited)
      return { baseClass, leading, propsFrom }
    },
  }
}
