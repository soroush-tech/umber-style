'use client'

import {
  createElement,
  Fragment,
  use,
  useContext,
  useInsertionEffect,
  useMemo,
  type ReactElement,
} from 'react'
import { type DeepPartial, type Engine, type ThemeInput } from '@umber-style/core'
import {
  createScopeClassName,
  mergeTheme,
  readThemeOrEmpty,
  readDefaultName,
  readThemeSet,
  resolveThemeInput,
  type ThemeScopeValue,
  type ThemeSetProps,
} from '@umber-style/core/internal'
import { useProvidedCache } from '../cache'
import { addMark, completeTheme, getMarksContext } from './ProviderScope'
import { useStyleRegistry, type StyleRegistryStore } from '../server'
import { readMarkKey, type ThemeContexts } from './ThemeValue'
import type { ThemeSet, WebThemeProviderProps, WebThemeSetProviderProps } from '../types'

/** What a provider needs to render the style of its classes, where the build does that (a server render of the client build). */
export interface ServerStyleParts {
  /** The `<style href precedence>` elements of these classes (or root theme); none under a `StyleRegistry` (`registry`), which takes their texts. */
  createStyleElements(className: string, registry?: StyleRegistryStore): ReactElement[]
  /** The element that carries the options of the cache. */
  createStamp(): ReactElement
}

/** What `createThemeProvider` makes the web `ThemeProvider` from. */
export interface ThemeProviderParts<T> {
  /** The engine of the style: its base theme, and the engine over the cache of a `CacheProvider`. */
  engine: Engine<T>
  /** The contexts that the provider gives its theme and its view to. */
  contexts: ThemeContexts<T>
  /**
   * Whether the style sends style elements outside any cache provider: then a provider there has a place
   * for them in front of its content, on a server and in the browser, where it stays empty.
   */
  hasServerStyleElements: boolean
  /** Read at each render: the parts of a render that sends style elements, or undefined where the build inserts into its sheet (the browser). */
  getServerStyle(): ServerStyleParts | undefined
}

/**
 * Makes the web `ThemeProvider`. Its theme (or what a function of the theme above returns) is merged over
 * the theme above and given to the contexts: the real values, and the view that function styles read.
 *
 * - The outermost provider (none above it) renders no element: its theme is declared on `:root`, written
 *   in an insertion effect in the browser (so a change of theme rewrites that rule and renders no styled
 *   component) and during the render where there is no document (a server render). It gives the engine
 *   the shape of its tokens when it has none (`adoptTheme`), which is not a base theme that a tree with no
 *   provider reads.
 * - A nested provider renders its wrapper: the theme class of the theme it was given (with the boundary
 *   and scheme markers that conditions use), the theme class of the themes of the nested providers above
 *   it and its own, merged (so that it is right where its element is not inside their wrappers, in a
 *   portal; the outermost theme is left out, as it is on `:root` or on the class of `<html>`, which reach
 *   every element), and the scope class, which has `display: contents`.
 * - With `isRoot` it renders no element and makes no rule: the app puts `themeClass(theme)` on an ancestor
 *   of its own, usually `<html>`.
 * - With `themes` (a set of named themes) the outermost provider declares one root rule for the whole
 *   set, keyed by an attribute on `<html>` that a script and later a switch write; a nested one follows
 *   that attribute (no attribute on its wrapper) or, with `mode`, stays on one name (its wrapper has the
 *   attribute). The set is given to `SetContext`. A provider given `theme` is as it always was.
 *
 * On a server, where the build renders style elements, it sends those of its rules, and the stamp, in
 * one place in front of its content. The browser renders that place empty, so that both render the same
 * tree: React's `useId` reads its shape.
 *
 * Whether a provider is above is read from the marks that both builds write (`ProviderScope`), by the
 * prefix of the engine's cache: a provider of the server build above makes this one nested too. Its theme
 * is in the same context (the browser part of that provider puts it there, as plain data), so the theme
 * above is the nearest provider's of either build.
 *
 * Under a `CacheProvider` it works with the engine over the cache that the provider gives (the same base
 * theme, the prefix of that cache), sends no style element, and is the outermost one when no provider of
 * that cache is above it: its theme is declared on `:root` in that cache, which is the root of the
 * document of that cache (an iframe's).
 */
export function createThemeProvider<T extends object>({
  engine: baseEngine,
  contexts: { ThemeContext, ViewContext, SetContext },
  hasServerStyleElements,
  getServerStyle,
}: ThemeProviderParts<T>) {
  return function ThemeProvider(
    props: WebThemeProviderProps<T> | WebThemeSetProviderProps<T, string>
  ): ReactElement {
    const {
      theme,
      colorScheme,
      className,
      as = 'div',
      isRoot,
      children,
    } = props as Partial<WebThemeProviderProps<T>>
    const themes = (props as ThemeSetProps).themes
    const cache = useProvidedCache()
    const registry = useStyleRegistry()
    const engine = cache === undefined ? baseEngine : baseEngine.withCache(cache)
    const MarksContext = getMarksContext()
    const marks = use(MarksContext)
    // A provider of another cache is not of this engine: with none of this one above, it starts its own.
    const key = readMarkKey(baseEngine, cache)
    const above = marks.get(key)
    const outer =
      completeTheme(useContext(ThemeContext), engine, engine.cache.prefix) ?? engine.givenTheme
    const outerSet = useContext(SetContext)
    const isOutermost = above === undefined && !isRoot
    const isNested = above !== undefined && !isRoot
    // Every build throws for a set that cannot be one; a provider given `theme` alone gets undefined.
    const read = readThemeSet(props as ThemeSetProps, { isOutermost })
    // The same settings stay the same object while their text does, so that what depends on it is not made again.
    const readKey = read && JSON.stringify(read)
    const set = useMemo(() => read, [readKey]) // eslint-disable-line react-hooks/exhaustive-deps
    const name = set && (set.mode ?? readDefaultName(set))
    // What each name was given, resolved against the theme above (a function theme reads it).
    const givens = useMemo((): Record<string, DeepPartial<T>> => {
      const resolve = (input: unknown) =>
        resolveThemeInput(input as ThemeInput<T>, readThemeOrEmpty(outer), baseEngine.guardTheme)
      if (themes === undefined) return { '': resolve(theme) }
      return Object.fromEntries(Object.keys(themes).map((each) => [each, resolve(themes[each])]))
    }, [theme, themes, outer])
    const given = givens[name ?? '']
    // The first provider gives the engine the shape of its tokens, before its children render. It is not
    // a given base theme: what has no provider above never reads it.
    engine.adoptTheme(given as T)
    // A provider that stays on a name starts from the theme that name has above, so that it never mixes with the page.
    const base = (set?.mode === undefined ? undefined : outerSet?.themes[set.mode]) ?? outer
    const merged = useMemo(() => mergeTheme(base, given), [base, given])
    // The whole theme of each name: what a root rule declares and what a switch of the theme reads.
    const mergedByName = useMemo((): Record<string, T> => {
      if (set === undefined) return {}
      return Object.fromEntries(
        set.names.map((each) => [
          each,
          mergeTheme(isOutermost ? outer : (outerSet?.themes[each] ?? outer), givens[each]),
        ])
      ) as Record<string, T>
    }, [set, isOutermost, outer, outerSet, givens])
    // The themes of the nested providers down to this one, merged; the outermost theme is on `:root`.
    const nested = useMemo(
      () => (isNested ? mergeTheme(above.nested as T | undefined, given) : above?.nested),
      [isNested, above, given]
    )
    const wrapper = useMemo((): ThemeScopeValue | undefined => {
      if (!isNested) return undefined
      if (set !== undefined) {
        const kind = set.mode === undefined ? 'following' : 'fixed'
        const own = engine.declareThemeSet(
          set,
          kind === 'fixed' ? { [set.mode as string]: merged } : (givens as Record<string, T>),
          kind
        )
        return {
          as,
          className: [own, engine.scopeClass(), className].filter(Boolean).join(' '),
          ...(set.mode !== undefined && { attributes: { [set.attribute]: set.mode } }),
        }
      }
      return {
        as,
        className: createScopeClassName(
          engine,
          given,
          nested as DeepPartial<T>,
          colorScheme,
          className
        ),
      }
    }, [engine, isNested, set, merged, givens, given, nested, colorScheme, className, as])
    const below = useMemo(
      () => addMark(marks, key, { scope: wrapper ?? above?.scope ?? null, nested }),
      [marks, key, wrapper, above, nested]
    )
    const setValue = useMemo(
      (): ThemeSet<T> | undefined =>
        set && {
          names: set.names,
          defaultTheme: set.defaultTheme,
          attribute: set.attribute,
          storageKey: set.storageKey,
          system: set.system,
          colorSchemes: set.colorSchemes,
          themes: mergedByName,
        },
      [set, mergedByName]
    )
    const declareRoot = (): string =>
      set === undefined
        ? engine.declareRoot(merged, colorScheme)
        : engine.declareRootSet(set, mergedByName)
    useInsertionEffect(() => {
      if (isOutermost) declareRoot()
    }, [engine, isOutermost, set, merged, mergedByName, colorScheme]) // eslint-disable-line react-hooks/exhaustive-deps
    const hasDocument = typeof document !== 'undefined'
    const rootId = isOutermost && !hasDocument ? declareRoot() : undefined

    const content = (
      <MarksContext.Provider value={below}>
        <ThemeContext.Provider value={merged}>
          <SetContext.Provider value={setValue ?? outerSet}>
            <ViewContext.Provider value={engine.createThemeView(merged)}>
              {children}
            </ViewContext.Provider>
          </SetContext.Provider>
        </ThemeContext.Provider>
      </MarksContext.Provider>
    )
    const element = wrapper
      ? createElement(as, { ...wrapper.attributes, className: wrapper.className }, content)
      : content
    // Under a cache provider the app sends the rules of its cache itself.
    if (cache !== undefined || !hasServerStyleElements) return element
    const server = getServerStyle()
    if (server === undefined) return createElement(Fragment, null, null, element)
    // The rules that this provider stands for: its wrapper's classes, its root theme, or for `isRoot` the
    // theme classes that the app already made for its theme.
    const styled = wrapper?.className ?? rootId ?? engine.findThemeIds(given).join(' ')
    const sent = createElement(
      Fragment,
      null,
      server.createStamp(),
      ...server.createStyleElements(styled, registry)
    )
    return createElement(Fragment, null, sent, element)
  }
}
