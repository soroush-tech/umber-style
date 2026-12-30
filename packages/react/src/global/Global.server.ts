import { createElement, Fragment, type ReactElement } from 'react'
import type { Engine, GlobalRules } from '@umber-style/core'
import { GlobalRelease } from './GlobalRelease'
import {
  type StyleSender,
  collectGlobalTexts,
  readGlobalSets,
  withNonce,
  type RequestNonce,
} from '../server/index.server'
import type { GlobalProps } from '../types'

/**
 * The set as a server component writes it: each rule one layer further in, in the sub-layer `server` of
 * the global layer. A rule of the global layer itself, which is what the `Global` of a client component
 * writes, wins over a rule of its sub-layer whatever the order of the two in the document, and the order
 * is not one a server component can choose: a framework adds its elements after those of the client
 * components on a navigation or in a late piece of a stream. The id is another one, as the text is.
 * Without layers (`hasLayers: false`) the set is as it is, and the order decides.
 */
function toServerSet(prefix: string, set: GlobalRules): GlobalRules {
  const layer = `@layer ${prefix}-global{`
  return {
    ...set,
    id: `${set.id}-server`,
    rules: set.rules.map((rule) => `${layer}@layer server{${rule.slice(layer.length, -1)}}}`),
  }
}

/**
 * Makes `Global` for server components: no hook, no context. A function of the theme reads the view of
 * the theme that `readTheme` gives: the base theme (references for tokens, real values for raw keys), else
 * the theme of the first provider of the request, else an empty theme. The rules lose to those of a client
 * component's `Global` (`toServerSet`). They are written into the cache
 * for good, as a server unmounts nothing, and sent as the style of each set and of the animations it uses,
 * which `sendStyles` makes with the nonce of the request: each `href` is sent once. After them comes
 * `GlobalRelease`, a client component (an import of a `'use client'` file is a reference to it here), with
 * the sets as plain data: in the browser it lets the cache take the rules over and release them when the
 * page is left.
 */
export function createGlobal<T>(
  engine: Engine<T>,
  readTheme: () => T,
  readNonce: () => RequestNonce,
  sendStyles: StyleSender
) {
  return function Global({ styles }: GlobalProps<T>): ReactElement | Promise<ReactElement> {
    const resolved = readGlobalSets(engine, styles, engine.createThemeView(readTheme()))
    const { prefix, layerOrder } = engine.cache
    const sets = layerOrder ? resolved.map((set) => toServerSet(prefix, set)) : resolved
    for (const set of sets) engine.cache.insertGlobal(set, { isRendered: true })
    const written = sets.filter(({ rules }) => rules.length > 0)
    const release =
      written.length === 0
        ? []
        : [
            createElement(GlobalRelease, {
              key: 'release',
              prefix,
              sets: JSON.stringify(written.map(({ id, rules }) => [id, rules])),
            }),
          ]
    return withNonce(readNonce(), (nonce) =>
      createElement(
        Fragment,
        null,
        ...sendStyles(collectGlobalTexts(engine.cache, sets), nonce),
        ...release
      )
    )
  }
}
