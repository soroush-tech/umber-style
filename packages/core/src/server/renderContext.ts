/** The key under which a server render's context holds the ids of the root themes the render declared. */
const ROOTS_KEY = Symbol.for('umber-style.rendered-roots')

/** A render context that may hold the roots of its render. */
type RootsHolder = { [ROOTS_KEY]?: Set<string> }

/**
 * Records that the render of `context` (the object a framework gives one server render, such as the
 * context of Vue's `renderToString(app, context)`) declared the root theme `id`. A render can declare more
 * than one (several engines), so the ids are a set.
 */
export function recordRenderedRoot(context: object, id: string): void {
  const holder = context as RootsHolder
  const ids = holder[ROOTS_KEY] ?? new Set<string>()
  holder[ROOTS_KEY] = ids
  ids.add(id)
}

/** The ids of the root themes that the render of `context` recorded; none when it recorded none. */
export function readRenderedRoots(context: object): ReadonlySet<string> {
  return (context as RootsHolder)[ROOTS_KEY] ?? new Set<string>()
}
