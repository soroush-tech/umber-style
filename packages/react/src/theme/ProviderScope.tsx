'use client'

// A namespace import: the server build of React has no hooks and no `createContext`, and a server that
// loads the server build of this package with no bundler (which would make this module a reference)
// still loads this module. So nothing here calls React when the module loads.
import * as React from 'react'
import { type ColorScheme, type DeepPartial, type TokenOptions } from '@umber-style/core'
import {
  createThemeRule,
  mergeTheme,
  PAGE_SWITCH_KEY,
  readShownName,
  readSharedState,
  readSwitchAttribute,
  themeSwitchScript,
  ROOT_SELECTOR,
  toDeclarationText,
  type ThemeScopeValue,
  type ThemeSetDraft,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import { mergeCrossed } from './crossedTheme'
import type { ThemeSet } from '../themeTypes'
import { keepRootRule } from './keepRootRule'
import { resolveScopeSet } from './resolveScopeSet'
import { createNestedSetStyles, createRootSetStyle, declareRecord } from './setStyles'
import { useSwitchName } from './useSwitchName'

export { createNestedSetStyles, createRootSetStyle, keepRootRule }
import { NonceStyles, type StyleText } from '../server'

/** What a provider tells the components below it about itself, for its engine. */
export interface ProviderMark {
  /** The wrapper of the nearest nested provider, or null when there is none below the outermost one. */
  readonly scope: ThemeScopeValue | null
  /**
   * The themes that the nested providers gave, from the one below the outermost provider down to the
   * nearest, merged: what the class of a merged theme declares. Undefined when no nested provider is above.
   */
  readonly nested?: object
}

/**
 * The nearest provider above, for each engine: the key is the prefix of the engine's cache, or the cache
 * that a `CacheProvider` gives when it is another one. A key that is absent has no provider above. Both
 * builds write it: the provider of the client build, and the browser part of a provider of the server build.
 */
export type ProviderMarks = ReadonlyMap<unknown, ProviderMark>

const NO_MARKS: ProviderMarks = new Map()
// The context of the marks, shared by every copy of the binding in the program.
const sharedMarks = readSharedState('react.marks@1', () => ({
  context: undefined as React.Context<ProviderMarks> | undefined,
}))

/** The context of the marks, made on first use: where this module is loaded with the server build of React, nothing renders it. */
export function getMarksContext(): React.Context<ProviderMarks> {
  sharedMarks.context ??= React.createContext(NO_MARKS)
  return sharedMarks.context
}

/** `marks`, with `mark` as the nearest provider of `key`. */
export function addMark(marks: ProviderMarks, key: unknown, mark: ProviderMark): ProviderMarks {
  return new Map(marks).set(key, mark)
}

/**
 * The contexts of one prefix. `ThemeContext` holds the real theme of the nearest provider (its theme
 * merged over the ones above), of either build. `ViewContext` holds its view (references for tokens),
 * which stays the same object while only the values of variables change; a provider of the server build
 * sets it to undefined, and what reads it below makes the view of `ThemeContext`.
 */
export interface ThemeContexts<T> {
  /** The real theme of the nearest provider. */
  ThemeContext: React.Context<T | undefined>
  /** The view of the nearest provider (references for tokens), or undefined where a provider of the server build is nearest. */
  ViewContext: React.Context<T | undefined>
  /** The theme set of the nearest provider that was given `themes`: what a switch of the theme reads. Undefined where none is above. */
  SetContext: React.Context<ThemeSet<T> | undefined>
}

/** Makes the contexts of one style. */
export function createThemeContexts<T>(): ThemeContexts<T> {
  return {
    ThemeContext: React.createContext<T | undefined>(undefined),
    ViewContext: React.createContext<T | undefined>(undefined),
    SetContext: React.createContext<ThemeSet<T> | undefined>(undefined),
  }
}

/** What a crossed theme is completed with in the client build: the base theme given to an engine, and how that engine names its tokens. */
export interface CrossingHolder {
  /** The base theme given to the engine, or undefined. */
  readonly givenTheme: unknown
  /** The token options of the engine, which say which values of a theme are raw. */
  readonly tokenOptions: Readonly<TokenOptions>
  /** Tells the cache of the engine the theme set of the page, for the conditions that it compiles (`Engine.registerThemeSet`). */
  readonly registerThemeSet?: (settings: ThemeSetSettings) => void
}

/** The styles of the client build of one prefix: the contexts they share, and the engine whose base theme a provider of the server build merges over. */
export interface PrefixStyle {
  /** The contexts that every style of the prefix reads and its providers give. */
  readonly contexts: ThemeContexts<unknown>
  /** What holds the base theme given to the engine, once a style of the client build has one; undefined before. */
  holder?: CrossingHolder
}

// The styles of each prefix, and the default style's claim, shared by every copy of the binding in the
// program: a style of one copy and a provider of another read the same contexts.
const prefixes = readSharedState('react.prefix-styles@1', () => ({
  styles: new Map<string, PrefixStyle>(),
  claim: undefined as { readPrefix(): string; style: PrefixStyle } | undefined,
}))

/**
 * The default style's claim on a prefix: its contexts exist before its engine and its prefix, which
 * `readPrefix` gives on demand. The prefix is the one it will have when its options are set.
 */
export function claimPrefixStyle(readPrefix: () => string, style: PrefixStyle): void {
  prefixes.claim = { readPrefix, style }
}

/**
 * The styles of `prefix`, recorded on first use: the default style's when it claims that prefix, else
 * new contexts. Every style of one prefix (the default one, each `createStyle`) shares them, as they
 * share its marks, and so does the browser part of a provider of the server build, which needs no engine.
 */
export function readPrefixStyle(prefix: string): PrefixStyle {
  const { styles, claim } = prefixes
  let style = styles.get(prefix)
  if (style === undefined) {
    style = claim?.readPrefix() === prefix ? claim.style : { contexts: createThemeContexts() }
    styles.set(prefix, style)
  }
  return style
}

// The themes that a provider of the server build gave the contexts of its prefix with no base theme under
// them, shared by every copy of the binding: the theme of a provider of one copy is read by a style of another.
const unbased = readSharedState('react.unbased-themes@1', () => new WeakSet<object>())

/**
 * `theme`, read from the theme context of `prefix`, as a style whose engine is `holder` reads it. A
 * provider of the server build that rendered before any style of the client build of its prefix was loaded
 * (on the first request of a server, at hydration, before a navigation loads the module of a client
 * component) had no base theme to merge its theme over: that theme is merged over the base theme of
 * `holder` here (`mergeCrossed`, which keeps the hidden members of the base where the raw values are the
 * same). Any other theme is itself, as it is with no base theme.
 */
export function completeTheme<T>(
  theme: T | undefined,
  holder: CrossingHolder | undefined,
  prefix: string
): T | undefined {
  if (theme === undefined || !unbased.has(theme as object)) return theme
  return mergeCrossed(holder?.givenTheme as T | undefined, theme as DeepPartial<T>, {
    prefix,
    tokens: holder?.tokenOptions,
    isBase: true,
  })
}

/**
 * The token options that name the variables of a theme, as plain data; the prefix is that of the
 * provider. `themeModes` are the `$modes` of the base theme of the engine: a theme that a provider gives
 * is read with them (it adds its own), and the browser needs the same ones to write the same variables.
 */
export type SentTokens = Pick<TokenOptions, 'rawKeys' | 'lengthKeys' | 'modes'> & {
  readonly themeModes?: Readonly<Record<string, string>>
}

/** The base theme as a provider of the server build sends it: plain data, and the `@property` rules of its registered variables. */
export interface ScopeBase {
  /** The base theme, as plain data. */
  readonly theme: object
  /** The `@property` rules of the registered variables of the base theme, or ''. */
  readonly properties: string
}

/** The theme set of a provider of the server build as plain data: its settings, and what each name was given. */
export interface ScopeSet {
  /** The settings that `readThemeSetDraft` read: a follower given no `defaultTheme` has none, the browser takes the set above's. */
  readonly settings: ThemeSetDraft
  /** The theme each name was given (after a function theme was called), as plain data. */
  readonly plains: Readonly<Record<string, object>>
}

/** What a provider of the server build sends of its rules, besides the theme it was given: the browser makes the rule of the outcome it picks. */
export interface ScopeTheme {
  /** The element of the wrapper. */
  readonly as: string
  /** The classes of the wrapper: the theme class, the boundary and scheme markers, the scope class, `className`. */
  readonly className: string
  /** The theme set, when the provider was given `themes`: the browser makes the rules of its blocks. */
  readonly set?: ScopeSet
  /** The attributes of the wrapper besides its class: the default name of a nested provider that has a switch. */
  readonly attributes?: Readonly<Record<string, string>>
  /** The theme class of the given theme: the class, and the `href` of its rule when the provider is nested. */
  readonly classId: string
  /** The `href` of the root rule, when it is the outermost provider. */
  readonly rootId: string
  /** The order statement of the layers of the cache, or '' without layers. */
  readonly layerOrder: string
  /** The color scheme that the rule of the given theme sets. */
  readonly colorScheme?: ColorScheme
  /** The token options of the engine: one object for each engine, which a payload holds once. */
  readonly tokens: SentTokens
  /** The `@property` rules of the registered variables of the given theme, or ''. */
  readonly properties: string
  /** Whether the given theme declares every variable of the base theme: its root rule needs no base theme. */
  readonly isWhole: boolean
  /**
   * The base theme, which the root rule declares before the given theme, when that one does not declare
   * all of it and the provider was the first of its request. It is one object for each base theme, which a
   * payload of server components holds once however many providers name it. A provider that has neither
   * can only be nested.
   */
  readonly base?: ScopeBase
  /** The style elements of the other classes of the wrapper: the scope class, and the classes in `className`. */
  readonly styles: readonly StyleText[]
  /** The nonce of the cache (`CacheOptions.nonce`), which every style element of the provider carries. */
  readonly nonce?: string
  /** Whether its style texts go to `NonceStyles` instead of `<style href precedence>` elements: the request had a nonce, from a nonce source or the cache (`isInlineMode`). */
  readonly isInline?: boolean
}

/** The props of `ProviderScope`: what a provider of the server build hands to its browser part. */
export interface ProviderScopeProps {
  /** The prefix of the engine's cache: the key of its mark, and of its contexts. */
  readonly prefix: string
  /** The theme the provider was given (after a function theme was called), as plain data; with the default left open, the first name's. */
  readonly given: object
  /** The name that the `theme` prop of a provider with `themes` gave: it controls the provider, which ignores the switch. */
  readonly controlled?: string
  /** The rules and the wrapper; none for a provider with `isRoot`, which renders neither. */
  readonly theme?: ScopeTheme
  /** The subtree that the theme applies to. */
  readonly children?: React.ReactNode
}

/** The declarations of the variables of `values`, `--name:value;` for each: the text that the engine's `readThemeText` gives. */
export function declareValues(prefix: string, values: object, tokens: SentTokens): string {
  return toDeclarationText(Object.entries(declareRecord(prefix, values, tokens)))
}

/** The declarations of the given theme, and its color-scheme. */
function declareOwn(prefix: string, given: object, theme: ScopeTheme): string {
  const { colorScheme, tokens } = theme
  return declareValues(prefix, given, tokens) + (colorScheme ? `color-scheme:${colorScheme};` : '')
}

/** The style element of the root rule (the base theme, then the given one, on `:root`) and that rule alone; none when it declares nothing. */
export function createRootStyle(
  prefix: string,
  given: object,
  theme: ScopeTheme
): { style: StyleText; rule: string } | undefined {
  const { base, layerOrder, rootId, tokens, properties } = theme
  const body =
    (base === undefined ? '' : declareValues(prefix, base.theme, tokens)) +
    declareOwn(prefix, given, theme)
  if (body === '') return undefined
  const rule = createThemeRule(prefix, layerOrder !== '', ROOT_SELECTOR, body)
  const text = layerOrder + (base?.properties ?? '') + properties + rule
  return { style: { href: rootId, text }, rule }
}

/** The style elements of a nested provider: of its theme class (none when it declares nothing), then of its other classes. */
export function createNestedStyles(
  prefix: string,
  given: object,
  theme: ScopeTheme
): readonly StyleText[] {
  const { classId, layerOrder, properties, styles } = theme
  const own = declareOwn(prefix, given, theme)
  if (own === '') return styles
  const rule = createThemeRule(prefix, layerOrder !== '', `.${classId}`, own)
  return [{ href: classId, text: layerOrder + properties + rule }, ...styles]
}

/**
 * The browser part of a provider of the server build, which renders it with the theme it was given, as
 * plain data, and the data of its rules. Whether a provider of the same engine is above is decided here,
 * in the tree as it is rendered: a server render of a part of the page (a client-side navigation renders
 * only the segment that changed) does not render the providers of the layouts above it, which are mounted
 * in the browser. Rendered on the server as any client component is, it makes the same choice in the
 * first HTML. The rules are made here from the values, with the core's tokens, so the server and the
 * browser write the same text from the same props, with or without an engine of the client build.
 *
 * - Nested: it renders the style element of the theme class of its theme, those of its other classes, and
 *   its wrapper.
 * - Outermost: no element; the style element of its root rule (the base theme, then its theme, on
 *   `:root`), and, once committed in the browser, it leaves that root rule alone in the document. A
 *   provider that has no base theme for that rule (see `ScopeTheme.base`) is nested instead.
 * - With no rules (`isRoot`): no element, no rule.
 *
 * Its style elements are `<style href precedence>` elements, or, when the request had a nonce under a nonce
 * source (`ScopeTheme.isInline`), one `NonceStyles` with their texts.
 *
 * In each case it marks its prefix for the providers below, of both builds, and gives the contexts of
 * its prefix the theme merged over the theme of the provider above it in the page, of either build, else
 * over the base theme of the client build: `useTheme()` of a client component below reads it.
 */
export function ProviderScope({
  prefix,
  given: sentGiven,
  controlled,
  theme,
  children,
}: ProviderScopeProps): React.ReactElement {
  const MarksContext = getMarksContext()
  const marks = React.use(MarksContext)
  const above = marks.get(prefix)
  // A provider that rendered after another one in its request, with a partial theme, has no base theme
  // for a root rule: where nothing is above it (beside the outermost one), it renders its wrapper too.
  const isNested =
    theme !== undefined && (above !== undefined || (!theme.isWhole && theme.base === undefined))
  // The server checked every error of a set but this one, which only the tree tells.
  if (theme?.set?.settings.switchKey !== undefined && !isNested) {
    throw new TypeError(
      'ThemeProvider: switchKey is for a nested provider: the outermost one is the switch of the page, which useSwitchTheme() reaches with no key.'
    )
  }
  const { contexts, holder } = readPrefixStyle(prefix)
  const outerSet = React.use(contexts.SetContext) as ThemeSet<object> | undefined
  const inherit = isNested ? outerSet?.defaultTheme : undefined // what a follower with no default takes
  const resolved = React.useMemo(() => theme && resolveScopeSet(theme, inherit), [theme, inherit])
  const set = resolved?.set
  const settings = set?.settings
  const own = resolved?.theme ?? theme
  const given = resolved?.given ?? sentGiven
  // The switch this provider holds: the page's (the outermost one with themes), its own, or none.
  const hasSwitch = settings !== undefined && (!isNested || settings.switchKey !== undefined)
  const element = React.useRef<Element | null>(null)
  const current = useSwitchName({
    key: !hasSwitch ? undefined : isNested ? settings.switchKey : PAGE_SWITCH_KEY,
    set: settings,
    controlled,
    element,
  })
  // The wrapper stays the same object while its element and classes do, for the marks below.
  const as = own?.as as string
  const className = own?.className as string
  // The attribute of a provider with a switch follows the name that the switch shows.
  const attribute =
    settings?.switchKey === undefined ? undefined : readSwitchAttribute(settings, current)
  const attributes = React.useMemo(
    () =>
      attribute === undefined
        ? undefined
        : { [(settings as ThemeSetSettings).attribute]: attribute },
    [attribute, settings]
  )
  const wrapper = React.useMemo(
    (): ThemeScopeValue | undefined => (isNested ? { as, className, attributes } : undefined),
    [isNested, as, className, attributes]
  )
  // With isRoot the theme is the class on an ancestor, as for a provider of the client build with isRoot:
  // it passes on the wrapper above.
  const scope = theme === undefined ? (above?.scope ?? null) : (wrapper ?? null)
  // A nested provider adds its theme to those of the nested providers above, for the merged class of a
  // nested provider of the client build below; the outermost one adds nothing, and isRoot passes them on.
  const nested = React.useMemo(() => {
    if (isNested) return mergeTheme(above?.nested, given)
    return theme === undefined ? above?.nested : undefined
  }, [isNested, above, given, theme])
  const below = React.useMemo(
    () => addMark(marks, prefix, { scope, nested }),
    [marks, prefix, scope, nested]
  )
  const base = holder?.givenTheme as object | undefined
  const context = React.use(contexts.ThemeContext) as object | undefined
  const outer = completeTheme(context, holder, prefix) ?? base
  const tokens = holder?.tokenOptions
  // The outermost provider with themes is the page's: the conditions that the styles of this prefix compile read its set.
  if (settings !== undefined && !isNested) holder?.registerThemeSet?.(settings)
  // `values` read over `over`: with no base theme under it (no style of the client build of the prefix
  // is loaded yet, and none of the providers above had one), the theme is a copy of its own, marked for
  // the styles that read it.
  const mergeOver = React.useCallback(
    (over: object | undefined, values: object) => {
      if (over !== undefined && !unbased.has(over)) {
        return mergeCrossed(over, values, { prefix, tokens, isBase: over === base })
      }
      const copy = { ...mergeTheme(over, values) }
      unbased.add(copy)
      return copy
    },
    [prefix, tokens, base]
  )
  const merged = React.useMemo(() => mergeOver(outer, given), [mergeOver, outer, given])
  // The whole theme of each name, for the set that this provider gives below it.
  const mergedByName = React.useMemo((): Record<string, object> | undefined => {
    if (set === undefined) return undefined
    return Object.fromEntries(
      set.settings.names.map((name) => [
        name,
        mergeOver(outerSet?.themes[name] ?? outer, set.plains[name]),
      ])
    )
  }, [set, mergeOver, outerSet, outer])
  // The theme that `useTheme()` reads below: that of the name a switch shows, where this provider holds one.
  const readable = hasSwitch
    ? (mergedByName as Record<string, object>)[readShownName(settings, current)]
    : merged
  // Every theme that the provider above can show, as the switch of this one never mixes with them.
  const inherited = React.useMemo(
    (): readonly object[] =>
      outerSet === undefined ? [outer ?? {}] : Object.values(outerSet.themes),
    [outerSet, outer]
  )
  const setValue = React.useMemo(
    (): ThemeSet<object> | undefined =>
      set && mergedByName && { ...set.settings, themes: mergedByName },
    [set, mergedByName]
  )
  const styles = React.useMemo(() => {
    if (theme === undefined) return { list: [] as readonly StyleText[], rule: undefined }
    if (set !== undefined) {
      if (isNested) {
        return {
          list: createNestedSetStyles(
            prefix,
            own as ScopeTheme,
            set,
            mergedByName as Record<string, object>,
            inherited
          ),
          rule: undefined,
        }
      }
      const root = createRootSetStyle(prefix, theme, set)
      return { list: [root.style], rule: root.rule }
    }
    if (isNested) return { list: createNestedStyles(prefix, given, theme), rule: undefined }
    const root = createRootStyle(prefix, given, theme)
    return { list: root === undefined ? [] : [root.style], rule: root?.rule }
  }, [prefix, given, theme, own, set, isNested, mergedByName, inherited])
  const rootRule = styles.rule
  const rootId = theme?.rootId
  React.useLayoutEffect(() => {
    if (rootRule !== undefined) keepRootRule(prefix, rootId as string, rootRule, document)
  }, [prefix, rootId, rootRule])

  const content = React.createElement(
    MarksContext.Provider,
    { value: below },
    React.createElement(
      contexts.ThemeContext.Provider,
      { value: readable },
      React.createElement(
        contexts.SetContext.Provider,
        { value: setValue ?? outerSet },
        React.createElement(contexts.ViewContext.Provider, { value: undefined }, children)
      )
    )
  )
  // A provider with a switch has a script as its first child, which sets the stored name on the wrapper
  // before the first paint; the wrapper may differ from the server's markup in that attribute only.
  const script =
    settings?.switchKey === undefined
      ? undefined
      : React.createElement('script', {
          nonce: theme?.nonce,
          dangerouslySetInnerHTML: { __html: themeSwitchScript(settings) },
        })
  return React.createElement(
    React.Fragment,
    null,
    theme?.isInline
      ? React.createElement(NonceStyles, {
          key: 'nonce-styles',
          prefix,
          texts: styles.list,
          nonce: theme.nonce,
        })
      : styles.list.map(({ href, text }) =>
          React.createElement(
            'style',
            { key: href, href, precedence: prefix, nonce: theme?.nonce },
            text
          )
        ),
    wrapper === undefined
      ? content
      : React.createElement(
          wrapper.as,
          {
            ...wrapper.attributes,
            className: wrapper.className,
            ref: element,
            ...(script && { suppressHydrationWarning: true }),
          },
          script,
          content
        )
  )
}
