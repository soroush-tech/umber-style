// A namespace import, as `ProviderScope` has: the server build of React has no hooks and no
// `createContext`, and a server that loads this module with it must still load.
import * as React from 'react'
import { readSharedState } from '@umber-style/core/internal'

/** What a provider keeps beside a value it gives to a context. */
interface Kept {
  /** The value it gives now. */
  readonly value: unknown
  /** The value of its first render: what the HTML below it was made with, where it was a hydration. */
  readonly rendered: unknown
}

// The context that holds what is kept of another one, shared by every copy of the binding in the program.
const shared = readSharedState(
  'react.kept-contexts@1',
  () => new WeakMap<object, React.Context<Kept | undefined>>()
)

/** The context of what is kept of `Context`, made on first use. */
function getKeptContext(Context: object): React.Context<Kept | undefined> {
  let kept = shared.get(Context)
  if (kept === undefined) {
    kept = React.createContext<Kept | undefined>(undefined)
    shared.set(Context, kept)
  }
  return kept
}

// The value does not come from a store: there is nothing to subscribe to.
const subscribe = () => () => undefined

// One function for each value. A new one at each render would make React add an effect to every component
// that reads, at every render.
const readers = new WeakMap<object, () => unknown>()
const readNothing = () => undefined

/** The function that returns `value`, a theme, a mark or nothing: the same one each time. */
function getReader<V>(value: V): () => V {
  if (value === undefined) return readNothing as () => V
  let read = readers.get(value as object)
  if (read === undefined) {
    read = () => value
    readers.set(value as object, read)
  }
  return read as () => V
}

/**
 * `current`, but in the render of a hydration (and on a server) `rendered`: React asks the second function
 * there only, and renders again where the two differ.
 */
export function useHydrationValue<V extends object | undefined>(current: V, rendered: V): V {
  return React.useSyncExternalStore(subscribe, getReader(current), getReader(rendered))
}

/**
 * The value of `Context`, but in the render of a hydration the one its provider rendered first. A value
 * that no provider of the binding gave (an app's own `Context.Provider`) is read as it is.
 */
export function useHydratedContext<V extends object | undefined>(Context: React.Context<V>): V {
  const current = React.useContext(Context)
  const kept = React.useContext(getKeptContext(Context))
  return useHydrationValue(current, kept?.value === current ? (kept?.rendered as V) : current)
}

/**
 * Keeps the first `value` that a provider gives to `Context`, for `useHydratedContext` below: returns what
 * wraps the children of the provider.
 */
export function useKeptContext<V>(
  Context: React.Context<V>,
  value: V
): (children: React.ReactNode) => React.ReactElement {
  const [rendered] = React.useState(() => value)
  const kept = React.useMemo((): Kept => ({ value, rendered }), [value, rendered])
  return (children) =>
    React.createElement(getKeptContext(Context).Provider, { value: kept }, children)
}
