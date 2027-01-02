import type { NativeStyleObject } from '../native'
import { readHandler } from './readHandler'

/** What the plugins made a style of: the style as it was written, and how to make it again. */
interface Origin {
  readonly style: Record<string, unknown>
  readonly make: (style: NativeStyleObject) => NativeStyleObject
  /** What was made of the style without some of its keys, by those keys: the same object in every render. */
  readonly without: Map<string, NativeStyleObject>
}

const origins = new WeakMap<object, Origin>()

/** Remembers that `make` gave `made` for `style`. Nothing is kept for a style it gave back as it is. */
export function rememberOrigin(
  made: NativeStyleObject,
  style: NativeStyleObject,
  make: Origin['make']
): void {
  if (made === style || origins.has(made)) return
  origins.set(made, { style: style as Record<string, unknown>, make, without: new Map() })
}

/** The keys that `make` of `origin` writes for its `key` alone, as text: empty when it writes none. */
function readMadeKeys({ style, make }: Origin, key: string): string {
  return Object.keys(make({ [key]: style[key] } as NativeStyleObject)).join()
}

/** What `origin` makes without `keys`. */
function makeWithout(origin: Origin, keys: readonly string[]): NativeStyleObject {
  const name = keys.join()
  let made = origin.without.get(name)
  if (made === undefined) {
    const rest = Object.entries(origin.style).filter(([key]) => !keys.includes(key))
    made = origin.make(Object.fromEntries(rest) as NativeStyleObject)
    origin.without.set(name, made)
  }
  return made
}

/**
 * `entries`, the styles of an element in order, where a key that a later style writes too is taken out of an
 * earlier one when the plugins put the two under other keys: `left: 0` is the start under right to left and
 * `left: keep(0)` the end, and the platform would apply both. The same list when there is none, which is
 * known at once when no style holds a marked value.
 */
export function dropReplacedSides(entries: unknown[]): unknown[] {
  const found = entries.map((entry) => origins.get(entry as object))
  const isMarked = found.some((origin) => origin && Object.values(origin.style).some(readHandler))
  if (!isMarked) return entries
  const later = new Map<string, string>()
  let result = entries
  for (let index = entries.length - 1; index >= 0; index--) {
    const origin = found[index]
    if (origin === undefined) continue
    const replaced: string[] = []
    for (const key of Object.keys(origin.style)) {
      const made = readMadeKeys(origin, key)
      const last = later.get(key)
      if (last !== undefined && last !== made) replaced.push(key)
      // A side of `dir()` that is left out writes nothing, so it replaces nothing.
      else if (made !== '') later.set(key, made)
    }
    if (replaced.length === 0) continue
    if (result === entries) result = [...entries]
    result[index] = makeWithout(origin, replaced)
  }
  return result
}
