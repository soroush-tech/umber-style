// A namespace import: the server build of React has no `createContext` and no `use`, and a server that
// loads the server build of this package with no bundler still loads the client modules that import this
// one. So nothing here calls React when the module loads.
import * as React from 'react'
import { readSharedState } from '@umber-style/core/internal'
import type { StyleText } from './styleElements'

/** One style text that a request registered: the prefix of its engine, and the nonce it came with. */
interface RegisteredText extends StyleText {
  /** The prefix of the engine's cache: the first word of `data-umber` on the element that holds it. */
  readonly prefix: string
  /** The nonce the text came with: the request's (a source, the cache), or none. */
  readonly nonce?: string
}

/** What the style registry of one request holds, from the server render of its first HTML. */
export interface StyleRegistryStore {
  /** `<prefix> <href>` of each text registered in the request, so that each is written once. */
  readonly seen: Set<string>
  /** The texts registered and not written yet, in the order of registration. */
  readonly pending: RegisteredText[]
  /** The first nonce a text of the request came with: the nonce of the request. */
  nonce?: string
}

/** A new registry, empty: one for each request (and one for the page in the browser, where it stays empty). */
export function createRegistryStore(): StyleRegistryStore {
  return { seen: new Set(), pending: [] }
}

// The context of the registry, made on first use, and whether one has rendered in this program: until
// then no component reads the context, so that an app with none pays nothing. Shared by every copy of the
// binding in the program.
const shared = readSharedState('react.style-registry@1', () => ({
  context: undefined as React.Context<StyleRegistryStore | undefined> | undefined,
  isRendered: false,
}))

/** The context of the registry, made on first use. */
export function getRegistryContext(): React.Context<StyleRegistryStore | undefined> {
  shared.context ??= React.createContext<StyleRegistryStore | undefined>(undefined)
  return shared.context
}

/** Records that a registry has rendered in this program: from now on the components read its context. */
export function markRegistryRendered(): void {
  shared.isRendered = true
}

/**
 * The registry of the nearest `StyleRegistry` above, or undefined with none (read only once one has
 * rendered). It reads the context with `use`, which React does not count among the hooks.
 */
export function useStyleRegistry(): StyleRegistryStore | undefined {
  return shared.isRendered ? React.use(getRegistryContext()) : undefined
}

/**
 * Adds to `store` each of `texts` that the request has not registered, with the prefix and the nonce
 * they came with. Only where there is no document (the server render of the first HTML): in the browser a
 * registry holds nothing, as nothing would write it.
 */
export function registerTexts(
  store: StyleRegistryStore,
  prefix: string,
  texts: readonly StyleText[],
  nonce: string | undefined
): void {
  if (typeof document !== 'undefined') return
  store.nonce ??= nonce
  for (const { href, text } of texts) {
    const key = `${prefix} ${href}`
    if (store.seen.has(key)) continue
    store.seen.add(key)
    store.pending.push({ prefix, href, text, ...(nonce !== undefined && { nonce }) })
  }
}
