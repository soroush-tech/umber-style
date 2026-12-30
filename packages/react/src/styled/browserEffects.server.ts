import type { ElementType } from 'react'
import { isSheetEntry, type Cache, type StyleInput } from '@umber-style/core'
import { isMarkedValue, readEntrySource } from '@umber-style/core/internal'

/** How many class strings a component remembers before it forgets them all: a bound on its memory. */
export const REMEMBERED_LIMIT = 10_000

/** Adds to `found` the `browserEffect` of each marked value that `style` holds, at any depth. */
function collect(style: unknown, found: Set<ElementType>): void {
  if (isMarkedValue(style)) {
    const effect = style.handler?.browserEffect as ElementType | undefined
    if (effect !== undefined) found.add(effect)
  } else if (typeof style === 'object' && style !== null) {
    Object.values(style).forEach((value) => collect(value, found))
  }
}

/**
 * Makes what finds the browser effects of one styled component: what a server build renders so that the
 * effects of the marked values of the element's styles start in a browser.
 *
 * The styles of the component's own list are searched once. A registered class is searched only where its
 * rules are written here: the class of a base that a build compiled has none, and reading its style would
 * have the cache make and write it.
 */
export function createEffectFinder(cache: Cache, styles: readonly StyleInput[]) {
  // By class name, which is made of the contents: the cache registers a new object at each render.
  const searched = new Map<string, readonly ElementType[]>()
  let listed: readonly ElementType[] | undefined
  // The answer for a whole class string, so that a render of one seen before is one lookup.
  const rendered = new Map<string, readonly ElementType[]>()

  const readClass = (name: string): readonly ElementType[] | undefined => {
    const known = searched.get(name)
    if (known !== undefined) return known
    if (cache.getRules(name).length === 0) return undefined
    const style = cache.registered.get(name)
    if (style === undefined) return undefined
    const found = new Set<ElementType>()
    collect(style, found)
    const effects = [...found]
    searched.set(name, effects)
    return effects
  }

  const addListed = (style: unknown, found: Set<ElementType>): void => {
    if (Array.isArray(style)) style.forEach((item) => addListed(item, found))
    else if (typeof style === 'string') {
      style.split(' ').forEach((name) => readClass(name)?.forEach((effect) => found.add(effect)))
    } else if (isSheetEntry(style)) {
      const source = readEntrySource(style)
      if (source) collect(source.style, found)
      else addListed(style.className, found)
    } else collect(style, found)
  }

  /** The effects of one render; `className` is given where the styles of the list are not all of its class. */
  return (className: string | undefined): readonly ElementType[] => {
    if (listed === undefined) {
      const found = new Set<ElementType>()
      addListed(styles, found)
      listed = [...found]
    }
    if (className === undefined) return listed
    let effects = rendered.get(className)
    if (effects !== undefined) return effects
    effects = listed
    for (const name of className.split(' ')) {
      for (const effect of readClass(name) ?? []) {
        if (!effects.includes(effect)) effects = [...effects, effect]
      }
    }
    if (rendered.size >= REMEMBERED_LIMIT) {
      rendered.clear()
      searched.clear()
    }
    rendered.set(className, effects)
    return effects
  }
}
