'use client'

import {
  createElement,
  Fragment,
  use,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react'
import {
  type Cache,
  type DeepPartial,
  type Engine,
  type ThemeChoices,
  type ThemeInput,
} from '@umber-style/core'
import {
  createScopeClassName,
  mergeTheme,
  readSwitchKey,
  readThemeOrEmpty,
  readDefaultName,
  readShownName,
  readSwitchAttribute,
  readThemeSet,
  themeSwitchScript,
  resolveThemeInput,
  type ThemeScopeValue,
  type ThemeSetProps,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import { useProvidedCache } from '../cache'
import { useProviderChoices } from '../choices'
import { useHydratedContext, useKeptContext } from './hydratedContext'
import { addMark, completeTheme, getMarksContext, useProviderMark } from './providerState'
import { createRootMarkerElement, useStyleRegistry, type StyleRegistryStore } from '../server'
import { readMarkKey, type ThemeContexts } from './ThemeValue'
import { useIsServerHtml } from './useIsServerHtml'
import { useSwitchName } from './useSwitchName'
import type {
  ThemeSet,
  ThemeSetProviderProps,
  WebThemeProviderProps,
  WebThemeSetProviderProps,
} from '../types'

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

/** What `addStyle` needs of a render: where the provider is, and the text of its classes (read only where a server sends them). */
interface RenderTail {
  cache: ReturnType<typeof useProvidedCache>
  /** The cache of the engine the provider works with: the one of the cache provider, else the style's own. */
  engineCache: Cache
  registry: StyleRegistryStore | undefined
  isOutermost: boolean
  rootId: string | undefined
  getStyled(): string
}

/** What the wrapper of a nested provider with `themes` is made from. */
interface SetWrapperParts<T> {
  as: string
  className: string | undefined
  /** What each name was given, resolved against the theme above. */
  givens: Record<string, DeepPartial<T>>
  /** The whole theme of each name. */
  mergedByName: Record<string, T>
  /** Every theme that the provider above can show. */
  inherited: T[]
  /** The name that the switch shows. */
  current: string | undefined
}

/** The wrapper of a nested provider with `themes`: its set classes, the scope class and, with a `switchKey`, the attribute of the name shown. */
function createSetWrapper<T extends object>(
  engine: Engine<T>,
  set: ThemeSetSettings,
  { as, className, givens, mergedByName, inherited, current }: SetWrapperParts<T>
): ThemeScopeValue {
  const own =
    set.switchKey === undefined
      ? engine.declareThemeSet(set, givens as Record<string, T>, 'following')
      : engine.declareThemeSet(set, mergedByName, 'switch', inherited)
  const attribute = set.switchKey === undefined ? undefined : readSwitchAttribute(set, current)
  return {
    as,
    className: [own, engine.scopeClass(), className].filter(Boolean).join(' '),
    ...(attribute !== undefined && { attributes: { [set.attribute]: attribute } }),
  }
}

/** Where a provider sits: the outermost one (none of this engine above it, and not `isRoot`), or nested under another. */
function readPlace(isAbove: boolean, isRoot: boolean | undefined) {
  return { isOutermost: !isAbove && !isRoot, isNested: isAbove && !isRoot }
}

/** Whether a provider holds a switch: the page's (the outermost one with `themes`) or its own (a `switchKey`). */
function holdsSwitch(set: ThemeSetSettings | undefined, isOutermost: boolean): boolean {
  return set !== undefined && (isOutermost || set.switchKey !== undefined)
}

/** What each name was given (or the one theme, under `''`), resolved against the theme above: a function theme reads it. */
function resolveGivens<T extends object>(
  themes: Record<string, unknown> | undefined,
  theme: unknown,
  outer: T | undefined,
  guard: Engine<T>['guardTheme']
): Record<string, DeepPartial<T>> {
  const resolve = (input: unknown) =>
    resolveThemeInput(input as ThemeInput<T>, readThemeOrEmpty(outer), guard)
  if (themes === undefined) return { '': resolve(theme) }
  return Object.fromEntries(Object.keys(themes).map((each) => [each, resolve(themes[each])]))
}

/**
 * The whole theme of each name of `set`: what a root rule declares and what a switch reads. The
 * outermost provider merges over the theme above; a nested one over the outer set's theme of that name.
 */
function mergeByName<T extends object>(
  set: ThemeSetSettings | undefined,
  isOutermost: boolean,
  outer: T | undefined,
  outerSet: ThemeSet<T> | undefined,
  givens: Record<string, DeepPartial<T>>
): Record<string, T> {
  if (set === undefined) return {}
  const base = (name: string) => (isOutermost ? outer : (outerSet?.themes[name] ?? outer))
  return Object.fromEntries(
    set.names.map((each) => [each, mergeTheme(base(each), givens[each])])
  ) as Record<string, T>
}

/** What the set context below holds, or undefined for a provider given `theme` alone. */
function createSetValue<T>(
  set: ThemeSetSettings | undefined,
  themes: Record<string, T>
): ThemeSet<T> | undefined {
  if (set === undefined) return undefined
  const { names, defaultTheme, attribute, storageKey, system, colorSchemes } = set
  return { names, defaultTheme, attribute, storageKey, system, colorSchemes, themes }
}

/**
 * The script that sets the stored name on the wrapper of a provider with a switch, before the first paint;
 * none without one, and none where it cannot run: in a provider that the browser rendered first.
 */
function createSwitchScript(
  set: ThemeSetSettings | undefined,
  nonce: string | undefined,
  isServerHtml: boolean,
  choices: ThemeChoices | undefined
): ReactElement | undefined {
  if (set?.switchKey === undefined || !isServerHtml) return undefined
  return createElement('script', {
    nonce,
    dangerouslySetInnerHTML: { __html: themeSwitchScript({ ...set, choices }) },
  })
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
 *   set, keyed by an attribute on `<html>` that a script and the switch of the page write; a nested one
 *   follows that attribute (no attribute on its wrapper) or, with a `switchKey`, has a switch of its own: its
 *   wrapper has the attribute, a script as its first child sets it before the first paint, and its class has
 *   a rule for each name. The name that the switch shows (the `theme` prop, else the store; see
 *   `useSwitchName`) is the theme that `useTheme()` reads below; the view that styled components read is
 *   the default's and does not change, so a switch renders no styled component. The set is given to
 *   `SetContext`. A provider given `theme` alone is as it always was.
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
  /** The rendered provider, with what a server or a cache provider sends in front of it. */
  const addStyle = (
    rendered: ReactElement,
    { cache, engineCache, registry, isOutermost, rootId, getStyled }: RenderTail
  ): ReactElement => {
    // Under a cache provider the app sends the rules of its cache itself: the outermost provider names
    // its root in a marker, which React moves to the head, and the browser renders an empty place for it,
    // so that both render the same tree.
    // The classic mode (no style elements, no cache provider, no registry) names its root the same way,
    // with the engine's own cache.
    if (cache !== undefined || (!hasServerStyleElements && registry === undefined)) {
      if (!isOutermost) return rendered
      const marker = rootId === undefined ? null : createRootMarkerElement(engineCache, rootId)
      return createElement(Fragment, null, marker, rendered)
    }
    if (!hasServerStyleElements) return rendered
    const server = getServerStyle()
    if (server === undefined) return createElement(Fragment, null, null, rendered)
    const sent = createElement(
      Fragment,
      null,
      server.createStamp(),
      ...server.createStyleElements(getStyled(), registry)
    )
    return createElement(Fragment, null, sent, rendered)
  }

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
    // What is above, as a hydration reads it: a provider that hydrates late renders as the server did.
    const above = useProviderMark(marks, key)
    const themeAbove = useHydratedContext(ThemeContext)
    const outer = completeTheme(themeAbove, engine, engine.cache.prefix) ?? engine.givenTheme
    const outerSet = useHydratedContext(SetContext)
    const element = useRef<Element | null>(null)
    const isServerHtml = useIsServerHtml()
    const { isOutermost, isNested } = readPlace(above !== undefined, isRoot)
    // Every build throws for a set that cannot be one; a provider given `theme` alone gets undefined. A
    // follower given no `defaultTheme` takes the default of the set above (the page's, or a switch area's).
    const read = readThemeSet(props as ThemeSetProps, {
      isOutermost,
      inheritedDefault: outerSet?.defaultTheme,
      inheritedSystem: outerSet?.system,
    })
    // The same settings stay the same object while their text does, so that what depends on it is not made again.
    const readKey = read && JSON.stringify(read)
    const set = useMemo(() => read, [readKey]) // eslint-disable-line react-hooks/exhaustive-deps
    const defaultName = set && readDefaultName(set)
    // A style that this subtree compiles while it renders reads the set (its root rule is written in an insertion effect, after).
    if (isOutermost && set !== undefined) engine.registerThemeSet(set)
    // The switch this provider holds: the page's, its own, or none (it follows the switch above).
    const hasSwitch = holdsSwitch(set, isOutermost)
    const switchKey = readSwitchKey(hasSwitch, isOutermost, set?.switchKey)
    const controlled = typeof theme === 'string' ? theme : undefined
    const choices = useProviderChoices({
      choices: (props as ThemeSetProviderProps<T>).choices,
      key: switchKey,
      set,
      controlled,
    })
    const [current, isDeviceDark] = useSwitchName({
      key: switchKey,
      set,
      controlled,
      given: choices.given,
      element,
    })
    const shown = set && readShownName(set, current, isDeviceDark)
    // What each name was given, resolved against the theme above (a function theme reads it).
    const givens = useMemo(
      () => resolveGivens(themes, theme, outer, baseEngine.guardTheme),
      [theme, themes, outer]
    )
    // The default name's theme: what the view, the nested providers and the engine's shape come from.
    const given = givens[defaultName ?? '']
    // The first provider gives the engine the shape of its tokens, before its children render. It is not
    // a given base theme: what has no provider above never reads it.
    engine.adoptTheme(given as T)
    const merged = useMemo(() => mergeTheme(outer, given), [outer, given])
    // The whole theme of each name: what a root rule declares and what a switch of the theme reads.
    const mergedByName = useMemo(
      () => mergeByName(set, isOutermost, outer, outerSet, givens),
      [set, isOutermost, outer, outerSet, givens]
    )
    // The theme that `useTheme()` reads below: that of the name a switch shows, where this provider holds one.
    const readable = hasSwitch ? mergedByName[shown as string] : merged
    // Every theme that the provider above can show, as the switch of this one never mixes with them.
    const inherited = useMemo(
      (): T[] => (outerSet === undefined ? [outer as T] : Object.values(outerSet.themes)),
      [outerSet, outer]
    )
    // The themes of the nested providers down to this one, merged; the outermost theme is on `:root`.
    const nested = useMemo(
      () => (isNested ? mergeTheme(above?.nested as T | undefined, given) : above?.nested),
      [isNested, above, given]
    )
    const wrapper = useMemo((): ThemeScopeValue | undefined => {
      if (!isNested) return undefined
      if (set !== undefined) {
        return createSetWrapper(engine, set, {
          as,
          className,
          givens,
          mergedByName,
          inherited,
          current,
        })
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
    }, [
      engine,
      isNested,
      set,
      mergedByName,
      inherited,
      current,
      givens,
      given,
      nested,
      colorScheme,
      className,
      as,
    ])
    const scope = wrapper ?? above?.scope ?? null
    // What this provider rendered first, for what hydrates below it later.
    const [firstMark] = useState(() => ({ scope, nested }))
    const below = useMemo(
      () => addMark(marks, key, { scope, nested, rendered: firstMark }),
      [marks, key, scope, nested, firstMark]
    )
    const setValue = useMemo(() => createSetValue(set, mergedByName), [set, mergedByName])
    const setBelow = setValue ?? outerSet
    const keepTheme = useKeptContext(ThemeContext, readable as T | undefined)
    const keepSet = useKeptContext(SetContext, setBelow)
    // A server render that names its root in the page declares it for that page: the style element, or
    // the marker (under a cache provider, and in the classic mode), is in the page's markup, and the page's CSS holds the root only
    // when its markup has it.
    const hasRootElement = cache !== undefined || registry === undefined
    const declareRoot = (isRendered = false): string =>
      set === undefined
        ? engine.declareRoot(merged, colorScheme, { isRendered })
        : engine.declareRootSet(set, mergedByName, { isRendered })
    useInsertionEffect(() => {
      if (isOutermost) declareRoot()
    }, [engine, isOutermost, set, merged, mergedByName, colorScheme]) // eslint-disable-line react-hooks/exhaustive-deps
    const hasDocument = typeof document !== 'undefined'
    const rootId = isOutermost && !hasDocument ? declareRoot(hasRootElement) : undefined

    const content = (
      <MarksContext.Provider value={below}>
        <ThemeContext.Provider value={readable}>
          <SetContext.Provider value={setBelow}>
            <ViewContext.Provider value={engine.createThemeView(merged)}>
              {keepTheme(keepSet(children))}
            </ViewContext.Provider>
          </SetContext.Provider>
        </ThemeContext.Provider>
      </MarksContext.Provider>
    )
    const provided = choices.provide(content)
    // A provider with a switch has a script as its first child, which sets the stored name on the wrapper
    // before the first paint; the wrapper may differ from the server's markup in that attribute only.
    const script = createSwitchScript(set, engine.cache.nonce, isServerHtml, choices.scriptChoices)
    const wrapped =
      wrapper &&
      createElement(
        as,
        {
          ...wrapper.attributes,
          className: wrapper.className,
          ref: element,
          ...(script && { suppressHydrationWarning: true }),
        },
        script,
        provided
      )
    const rendered = wrapped ?? provided
    return addStyle(rendered, {
      cache,
      engineCache: engine.cache,
      registry,
      isOutermost,
      rootId,
      // The rules that this provider stands for: its wrapper's classes, its root theme, or for `isRoot` the
      // theme classes that the app already made for its theme.
      getStyled: () => wrapper?.className ?? rootId ?? engine.findThemeIds(given).join(' '),
    })
  }
}
