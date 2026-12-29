import { createConfiguration, noteFirstUse, pickServerTheme } from './configuration'
import { createPluginEngine } from './createEngine'
import type { CachePlugin } from '../style'
import type { BindingOptions, Engine } from './engineTypes'
import { createDeferredObject, createDeferredRecord } from './lazyRecord'
import { createDeferredThemedSheet } from './lazyComponent'

/** The options of a default style: those of its engine, or an engine to share, the base theme under its two names, and the plugins of its caches. */
export type ConfiguredOptions<T> = BindingOptions<T> & {
  serverTheme?: T
  theme?: T
  plugins?: readonly CachePlugin[]
}

/** What a default style needs of the style it binds to, which the forwarders and the deferred sheet read. */
interface BoundStyle {
  css: unknown
  StyleSheet: { create: unknown }
}

/**
 * The engine of the options of `configure`: the one they give, else a new one made from them; with the
 * base theme (`serverTheme`, else `theme`) when they have one.
 */
export function createConfiguredEngine<T extends object>(options: ConfiguredOptions<T>): Engine<T> {
  const engine = options.engine ?? createPluginEngine<T>(options, options.plugins ?? [])
  const base = pickServerTheme(options)
  if (base) engine.setTheme(base)
  return engine
}

/**
 * The default style of a binding: one style that is bound on first use, with the options `configure` gave,
 * and the members that stand in for it before then. `bind` makes the style from the options and whether
 * `configure` was called; it runs once, and again after other options replaced the first ones (development),
 * which `readVersion` counts so that the components that stand in for a styled component are made again.
 * Its members:
 *
 * - `getStyle` binds on first use and returns the style; `peekStyle` returns it only when it is bound.
 * - `configure` sets the options (see `createConfiguration`); `readOptions` reads them.
 * - `forward(key)` is the member `key` of the style as a function that binds the style when it is called.
 * - `css` is `css()` of the style, made on first use: a module can call it before `configure`.
 * - `createSheet(methods, entries)` is `StyleSheet.create` of the style: an object sheet is its entries,
 *   made when a key is read; a sheet made from a function of the theme is a stand-in whose handles
 *   (`sheet.card`) can be read at once. `methods` are the functions of such a sheet (`resolve`, and `prepare`
 *   on React Native); `entries` is given where a handle is read through `useStyle` (`isMerged` for a binding
 *   that merges the objects of a list into one).
 */
export function createDeferredStyle<O extends object, S extends BoundStyle>(
  bind: (options: O, isConfigured: boolean) => S
) {
  let bound: S | undefined
  // Counts the times the default style was bound again after other options replaced the first ones
  // (development): the components that stand in for a styled component are made again for the new one.
  let version = 0
  const configuration = createConfiguration<O>({
    isBound: () => bound !== undefined,
    replace: () => {
      bound = undefined
      version++
    },
  })

  const getStyle = (): S => {
    if (bound === undefined) {
      noteFirstUse()
      bound = bind(configuration.read(), configuration.isConfigured)
    }
    return bound
  }

  /** The member `key` of the style, as a function that binds the style when it is called, named `key`. */
  function forward<K extends keyof S>(key: K): S[K] {
    const forwarder = (...args: unknown[]) =>
      (getStyle()[key] as (...all: unknown[]) => unknown)(...args)
    return Object.defineProperty(forwarder, 'name', { value: String(key) }) as S[K]
  }

  const css = ((...args: unknown[]) =>
    createDeferredObject(() =>
      (getStyle().css as (...all: unknown[]) => object)(...args)
    )) as S['css']

  function createSheet(
    methods: readonly string[],
    entries?: { isMerged?: boolean }
  ): S['StyleSheet']['create'] {
    return ((styles: Record<string, unknown> | ((theme: never) => never)) => {
      const create = () => (getStyle().StyleSheet.create as (made: unknown) => never)(styles)
      return typeof styles === 'function'
        ? createDeferredThemedSheet(create as () => Record<string, never>, methods, (standIn) =>
            entries === undefined
              ? {}
              : {
                  readEntry: (key) =>
                    (
                      (getStyle() as unknown as { useStyle(sheet: object): object }).useStyle(
                        standIn
                      ) as Record<string, unknown>
                    )[key],
                  isMerged: entries.isMerged,
                }
          )
        : createDeferredRecord(styles, create as () => Record<string, never>)
    }) as S['StyleSheet']['create']
  }

  return {
    getStyle,
    peekStyle: () => bound,
    readVersion: () => version,
    readOptions: configuration.read,
    configure: configuration.set,
    forward,
    css,
    createSheet,
  }
}
