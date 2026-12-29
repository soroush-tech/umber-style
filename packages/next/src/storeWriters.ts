// A namespace import: this file is loaded with the client module of the package, which a server that
// loads it with no bundler loads too, and the server build of React lacks parts of the client build.
import * as React from 'react'
import { type UmberCache } from '@umber-style/core'
import { registerTexts, type StyleRegistryStore } from '@umber-style/react/internal'

/** One style text that a request registered: its prefix, `href`, text and nonce. */
type RegisteredText = StyleRegistryStore['pending'][number]

/** The texts that one element of a flush holds: those of one prefix, with one nonce, in order. */
export interface RegisteredGroup {
  /** The prefix of the engine's cache. */
  readonly prefix: string
  /** The nonce of the element. */
  readonly nonce?: string
  /** The `href` of each text. */
  readonly hrefs: readonly string[]
  /** The texts, joined. */
  readonly text: string
}

/**
 * Takes the texts registered since the last call, as the elements of one flush: one for each prefix and
 * nonce, in the order of their first text, each with its texts in order. A text that came with no nonce
 * gets the nonce of the request, when a text of the request came with one.
 */
export function takeRegistered(store: StyleRegistryStore): RegisteredGroup[] {
  const groups = new Map<string, { prefix: string; nonce?: string; texts: RegisteredText[] }>()
  for (const registered of store.pending.splice(0)) {
    const nonce = registered.nonce ?? store.nonce
    const key = `${registered.prefix} ${nonce ?? ''}`
    let group = groups.get(key)
    if (group === undefined) {
      group = { prefix: registered.prefix, nonce, texts: [] }
      groups.set(key, group)
    }
    group.texts.push(registered)
  }
  return [...groups.values()].map(({ prefix, nonce, texts }) => ({
    prefix,
    ...(nonce !== undefined && { nonce }),
    hrefs: texts.map(({ href }) => href),
    text: texts.map(({ text }) => text).join(''),
  }))
}

/** The style elements of a flush: `<style nonce data-umber="<prefix> <href>..." data-umber-registry>`, none when nothing is new. */
export function renderRegistered(store: StyleRegistryStore): React.ReactElement[] | null {
  const groups = takeRegistered(store)
  if (groups.length === 0) return null
  return groups.map(({ prefix, nonce, hrefs, text }) =>
    React.createElement(
      'style',
      {
        key: `${prefix} ${hrefs[0]}`,
        nonce,
        'data-umber': [prefix, ...hrefs].join(' '),
        'data-umber-registry': '',
      },
      text
    )
  )
}

// The registry that each cache given to a `StyleRegistry` writes its new rules to: that of the last
// registry that took the cache. Its `insert` is wrapped once.
const watchedCaches = new WeakMap<UmberCache, StyleRegistryStore>()

/**
 * Makes every group of rules that `cache` writes from now on, and has not written before, a text of
 * `store`, with the key of the cache as prefix and its nonce: the rules of the client components under the
 * `CacheProvider` of a `StyleRegistry`. `insert` is wrapped once for each cache; it calls the function it
 * wraps, so a wrapper of the app's own still sees every rule.
 */
export function watchCache(cache: UmberCache, store: StyleRegistryStore): void {
  const isWatched = watchedCaches.has(cache)
  watchedCaches.set(cache, store)
  if (isWatched) return
  const insert = cache.insert
  cache.insert = (selector, serialized, sheet, shouldCache) => {
    const { name, styles } = serialized
    if (cache.inserted[name] === undefined) {
      registerTexts(
        watchedCaches.get(cache) as StyleRegistryStore,
        cache.key,
        [{ href: name, text: styles }],
        cache.nonce
      )
    }
    insert.call(cache, selector, serialized, sheet, shouldCache)
  }
}
