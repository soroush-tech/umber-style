'use client'

// A namespace import: the server build of React has no hooks and no `createContext`, and a server that
// loads the server build of this package with no bundler (which would make this module a reference)
// still loads this module. So nothing here calls React when the module loads.
import * as React from 'react'
import { type ColorScheme, type ThemeChoices, type TokenOptions } from '@umber-style/core'
import {
  mergeTheme,
  readImplicitDefault,
  readSwitchKey,
  readShownName,
  readSwitchAttribute,
  themeSwitchScript,
  type ThemeScopeValue,
  type ThemeSetDraft,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import { useProviderChoices } from '../choices'
import { mergeCrossed } from './crossedTheme'
import type { ThemeSet } from '../themeTypes'
import { useHydratedContext, useKeptContext } from './hydratedContext'
import {
  addMark,
  completeTheme,
  getMarksContext,
  readPrefixStyle,
  unbased,
  useProviderMark,
} from './providerState'
import { keepRootRule } from './keepRootRule'
import { resolveScopeSet } from './resolveScopeSet'
import { createScopeStyles } from './setStyles'
import { useIsServerHtml } from './useIsServerHtml'
import { useSwitchName } from './useSwitchName'

export {
  createNestedSetStyles,
  createNestedStyles,
  createRootSetStyle,
  createRootStyle,
  declareValues,
} from './setStyles'
export {
  addMark,
  claimPrefixStyle,
  completeTheme,
  createThemeContexts,
  getMarksContext,
  readPrefixStyle,
  type CrossingHolder,
  type PrefixStyle,
  type ProviderMark,
  type ProviderMarks,
  type ThemeContexts,
} from './providerState'
export { keepRootRule }
import { NonceStyles, type StyleText } from '../server'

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
  /** The `choices` of a provider with `themes`: the theme choices of the request, which the providers below read too. */
  readonly choices?: ThemeChoices
  /** The rules and the wrapper; none for a provider with `isRoot`, which renders neither. */
  readonly theme?: ScopeTheme
  /** The subtree that the theme applies to. */
  readonly children?: React.ReactNode
}

/**
 * The style elements of the rules of a provider: `<style href precedence>` elements, or, with `isInline`,
 * one `NonceStyles` with their texts.
 */
function createStyleElements(
  prefix: string,
  texts: readonly StyleText[],
  theme: ScopeTheme | undefined
) {
  if (theme?.isInline) {
    return React.createElement(NonceStyles, {
      key: 'nonce-styles',
      prefix,
      texts,
      nonce: theme.nonce,
    })
  }
  return texts.map(({ href, text }) =>
    React.createElement('style', { key: href, href, precedence: prefix, nonce: theme?.nonce }, text)
  )
}

/**
 * The script of a provider with a switch, the first child of its wrapper, which sets the stored name on
 * the wrapper before the first paint; the wrapper may differ from the server's markup in that attribute
 * only. Undefined without a `switchKey`, and in a provider that the browser rendered first, where a script
 * does not run.
 */
function createSwitchScript(
  settings: ThemeSetSettings | undefined,
  nonce: string | undefined,
  isServerHtml: boolean,
  choices: ThemeChoices | undefined
) {
  if (settings?.switchKey === undefined || !isServerHtml) return undefined
  return React.createElement('script', {
    nonce,
    dangerouslySetInnerHTML: { __html: themeSwitchScript({ ...settings, choices }) },
  })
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
  choices: sentChoices,
  theme,
  children,
}: ProviderScopeProps): React.ReactElement {
  const MarksContext = getMarksContext()
  const marks = React.use(MarksContext)
  // What is above, as a hydration reads it: a provider that hydrates late renders as the server did.
  const above = useProviderMark(marks, prefix)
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
  const outerSet = useHydratedContext(contexts.SetContext) as ThemeSet<object> | undefined
  // What a provider with no default takes: the one of the set above, and the outermost one the implicit one.
  const draft = theme?.set?.settings
  const inherit = isNested
    ? outerSet?.defaultTheme
    : draft && readImplicitDefault(draft.names, draft.system)
  const inheritedSystem = isNested ? outerSet?.system : undefined
  const resolved = React.useMemo(
    () => theme && resolveScopeSet(theme, inherit, inheritedSystem),
    [theme, inherit, inheritedSystem]
  )
  const set = resolved?.set
  const settings = set?.settings
  const own = resolved?.theme ?? theme
  const given = resolved?.given ?? sentGiven
  // The switch this provider holds: the page's (the outermost one with themes), its own, or none.
  const hasSwitch = settings !== undefined && (!isNested || settings.switchKey !== undefined)
  const element = React.useRef<Element | null>(null)
  const isServerHtml = useIsServerHtml()
  const switchKey = readSwitchKey(hasSwitch, !isNested, settings?.switchKey)
  const choices = useProviderChoices({
    choices: sentChoices,
    key: switchKey,
    set: settings,
    controlled,
  })
  const [current, isDeviceDark] = useSwitchName({
    key: switchKey,
    set: settings,
    controlled,
    given: choices.given,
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
  // What this provider rendered first, for what hydrates below it later.
  const [rendered] = React.useState(() => ({ scope, nested }))
  const below = React.useMemo(
    () => addMark(marks, prefix, { scope, nested, rendered }),
    [marks, prefix, scope, nested, rendered]
  )
  const base = holder?.givenTheme as object | undefined
  const context = useHydratedContext(contexts.ThemeContext as React.Context<object | undefined>)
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
    ? (mergedByName as Record<string, object>)[readShownName(settings, current, isDeviceDark)]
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
  const styles = React.useMemo(
    () =>
      createScopeStyles(prefix, given, theme, set, {
        isNested,
        own,
        mergedByName,
        inherited,
      }),
    [prefix, given, theme, own, set, isNested, mergedByName, inherited]
  )
  const setBelow = setValue ?? outerSet
  const keepTheme = useKeptContext(contexts.ThemeContext, readable as never)
  const keepSet = useKeptContext(contexts.SetContext as React.Context<unknown>, setBelow)
  const rootRule = styles.rule
  const rootId = theme?.rootId
  React.useLayoutEffect(() => {
    if (rootRule !== undefined) keepRootRule(prefix, rootId as string, rootRule, document)
  }, [prefix, rootId, rootRule])

  const marked = React.createElement(
    MarksContext.Provider,
    { value: below },
    React.createElement(
      contexts.ThemeContext.Provider,
      { value: readable },
      React.createElement(
        contexts.SetContext.Provider,
        { value: setBelow },
        React.createElement(
          contexts.ViewContext.Provider,
          { value: undefined },
          keepTheme(keepSet(children))
        )
      )
    )
  )
  const content = choices.provide(marked)
  const script = createSwitchScript(settings, theme?.nonce, isServerHtml, choices.scriptChoices)
  return React.createElement(
    React.Fragment,
    null,
    createStyleElements(prefix, styles.list, theme),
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
