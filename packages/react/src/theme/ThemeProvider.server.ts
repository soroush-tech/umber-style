import { createElement, Fragment, type ReactElement } from 'react'
import {
  isDevelopment,
  type DeepPartial,
  type Engine,
  type ThemeInput,
  type ThemeText,
} from '@umber-style/core'
import {
  completeThemeSet,
  createThemeClassName,
  createThemeId,
  hashString,
  readDefaultName,
  readImplicitDefault,
  readSwitchAttribute,
  readThemeModes,
  readThemeSetDraft,
  resolveThemeInput,
  type ThemeSetDraft,
  type ThemeSetProps,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import {
  isInlineMode,
  type StyleSender,
  withNonce,
  type RequestNonce,
  type ServerSlot,
  collectStyleTexts,
  createStampElement,
} from '../server/index.server'
import { toPlainTheme } from './plainTheme'
import {
  ProviderScope,
  type ScopeBase,
  type ScopeSet,
  type ScopeTheme,
  type SentTokens,
} from './ProviderScope'
import type { WebThemeProviderProps, WebThemeSetProviderProps } from '../types'

/** What the provider of the server build reads of the request and of the style. */
export interface ServerProviderParts<T> {
  /** The slot of the request: the theme of the first provider that renders in it, and whether one has. */
  readFirstSlot(): ServerSlot<DeepPartial<T> | undefined>
  /** The base theme of the style, or an empty object when it has none. */
  readBaseTheme(): T
  /** The nonce of the request for its style elements: the cache's, or the answer of the source the app registered. */
  readNonce(): RequestNonce
  /** What the style texts of a root provider are sent with, in the current request (`createStyleSender`). */
  sendStyles: StyleSender
}

/**
 * `theme` for a request whose nonce is `nonce`. Outside inline mode (`isInlineMode`) that nonce is the
 * cache's, which `theme` holds already: itself. In inline mode a copy with the nonce of the request, which
 * says so, whose texts `ProviderScope` gives to `NonceStyles`.
 */
function withThemeNonce(theme: ScopeTheme, nonce: string | undefined): ScopeTheme {
  return isInlineMode(nonce) ? { ...theme, nonce, isInline: true } : theme
}

/** `change` applied to what each name of `settings` was given in `themes`. */
function mapNames<V, R>(
  settings: ThemeSetDraft,
  themes: Readonly<Record<string, V>> | undefined,
  change: (value: V) => R
): Record<string, R> {
  return Object.fromEntries(
    settings.names.map((name) => [name, change((themes as Record<string, V>)[name])])
  )
}

/**
 * Makes the `ThemeProvider` for server components. A server component has no context, and a server
 * render of a part of the page (a client-side navigation renders only the segment that changed) does not
 * render the providers of the layouts above, so the server cannot tell whether a provider of the same
 * engine is above this one, nor what theme it has. It decides nothing: it renders `ProviderScope`, a
 * client component, with the theme it was given as plain data and what either outcome needs, and that
 * decides in the tree as it is rendered, on the server for the first HTML and in the browser after a
 * navigation. It puts the theme into the theme context of the client build too, merged over the theme
 * of the provider above it in the page, so `useTheme()` of a client component below reads it.
 *
 * The values of the theme are sent once: the rules are made from them in `ProviderScope`. A member that
 * cannot cross to a client component (a function, a symbol, a class instance) is left out, with one
 * warning in development. The first provider of a request also sends the base theme, for the root rule,
 * when the given theme does not declare all of it (one object for each base theme, which a payload holds
 * once), and the stamp of the cache options (a `<meta>`).
 *
 * It never gives the engine a base theme: that comes from `createStyle(theme)` or `configure({ theme })`.
 * A function theme is called with the base theme, in every render. With `isRoot` it makes no rule: it
 * sends the style of the theme classes that the app already made for its theme with `themeClass`, the
 * class it put on an ancestor, and renders `ProviderScope` with no rules.
 */
export function createThemeProvider<T extends object>(
  engine: Engine<T>,
  { readFirstSlot, readBaseTheme, readNonce, sendStyles }: ServerProviderParts<T>
) {
  const prefix = engine.cache.prefix
  // The token options as plain data, one object for the engine: they cross to `ProviderScope` too.
  const { rawKeys, lengthKeys, modes } = engine.tokenOptions
  const tokens = toPlainTheme({
    ...(rawKeys && { rawKeys }),
    ...(lengthKeys && { lengthKeys }),
    ...(modes && { modes }),
  }).theme as SentTokens
  // The tokens as sent with the `$modes` of the base theme (a theme a provider gives is read with them):
  // one object for each `$modes` of the base theme, which a payload holds once.
  let sentModes: { modes: object | undefined; tokens: SentTokens } | undefined
  const readSentTokens = (): SentTokens => {
    const modes = readThemeModes(engine.baseTheme)
    if (sentModes === undefined || sentModes.modes !== modes) {
      const themeModes = modes && (toPlainTheme(modes).theme as SentTokens['themeModes'])
      sentModes = { modes, tokens: themeModes ? { ...tokens, themeModes } : tokens }
    }
    return sentModes.tokens
  }
  // The base theme as sent, one object for each base theme.
  let sentBase: { theme: T; sent: ScopeBase } | undefined
  let hasWarned = false

  /** The plain data of `given`, with one warning in development for the first theme that has members left out. */
  const readPlain = (given: DeepPartial<T>): object => {
    const { theme, dropped } = toPlainTheme(given)
    if (dropped.length > 0 && !hasWarned && isDevelopment()) {
      hasWarned = true
      console.warn(
        `[${prefix}] A ThemeProvider of a server component was given a theme with members that cannot cross to a client component: ${dropped.join(', ')}. They are left out of the theme that client components read below it, where these members keep the values of the theme above.`
      )
    }
    return theme
  }

  /** The base theme as sent, for `base`. */
  const readBase = (base: T): ScopeBase => {
    if (sentBase?.theme !== base) {
      const { properties } = engine.readThemeText(base as DeepPartial<T>)
      sentBase = { theme: base, sent: { theme: toPlainTheme(base).theme, properties } }
    }
    return sentBase.sent
  }

  /**
   * What `ProviderScope` needs to render either outcome for the theme `given`. The base theme goes under a
   * theme that does not declare all of it, for its root rule, only from the first provider of a request:
   * one that renders after another one in the same request is below it or beside it, and is not the
   * outermost one of the page.
   */
  const describe = (
    given: DeepPartial<T>,
    { colorScheme, className, as = 'div' }: WebThemeProviderProps<T>,
    isFirst: boolean
  ): ScopeTheme => {
    const { cache, givenTheme: baseTheme } = engine
    const text = engine.readThemeText(given)
    const classId = createThemeId(prefix, text.declarations, colorScheme)
    const own = text.declarations + (colorScheme ? `color-scheme:${colorScheme};` : '')
    const baseText = baseTheme && engine.readThemeText(baseTheme as DeepPartial<T>)
    const names = new Set(text.names)
    // With no base theme there is nothing to declare under it.
    const isWhole = baseText === undefined || baseText.names.every((name) => names.has(name))
    const base = isWhole || !isFirst ? undefined : readBase(baseTheme as T)
    const others = [engine.scopeClass(), className].filter(Boolean).join(' ')
    const rootBody = (base === undefined ? '' : (baseText as ThemeText).declarations) + own
    return {
      as,
      className: [createThemeClassName(prefix, classId, colorScheme), others].join(' '),
      classId,
      rootId: `${prefix}-root-${hashString(rootBody)}`,
      layerOrder: cache.layerOrder,
      ...(colorScheme && { colorScheme }),
      tokens: readSentTokens(),
      properties: text.properties,
      isWhole,
      ...(base && { base }),
      styles: collectStyleTexts(cache, others),
      ...(cache.nonce !== undefined && { nonce: cache.nonce }),
    }
  }

  /**
   * What `ProviderScope` needs to render either outcome for a provider with `themes`. Its ids are named by
   * what it was given (the settings and the plain themes), so the server and the browser agree on them.
   * A set that is not whole sends the base theme whether or not this is the first provider of the request.
   */
  const describeSet = (
    settings: ThemeSetDraft,
    plains: Record<string, object>,
    givens: Record<string, DeepPartial<T>>,
    { className, as = 'div' }: WebThemeSetProviderProps<T>
  ): ScopeTheme => {
    const { cache, givenTheme: baseTheme } = engine
    const texts = settings.names.map((name) => engine.readThemeText(givens[name]))
    const baseText = baseTheme && engine.readThemeText(baseTheme as DeepPartial<T>)
    // With no base theme there is nothing to declare under it.
    const isWhole =
      baseText === undefined ||
      texts.every((text) => baseText.names.every((name) => text.names.includes(name)))
    const base = isWhole ? undefined : readBase(baseTheme as T)
    const others = [engine.scopeClass(), className].filter(Boolean).join(' ')
    const key = JSON.stringify({ settings, plains, isWhole })
    const classId = `${prefix}-theme-${hashString(key)}`
    // A provider with a switch renders the attribute of its default name (it has one: a switch cannot take it
    // from above); the browser part follows the switch.
    const attribute =
      settings.switchKey === undefined
        ? undefined
        : readSwitchAttribute(completeThemeSet(settings, undefined), undefined)
    // Each property rule once, whichever names declare the variable.
    const properties = [...new Set(texts.flatMap((text) => text.properties.split(/(?=@property)/)))]
    const set: ScopeSet = { settings, plains }
    return {
      as,
      className: [createThemeClassName(prefix, classId), others].join(' '),
      classId,
      rootId: `${prefix}-root-${hashString(key)}`,
      layerOrder: cache.layerOrder,
      tokens: readSentTokens(),
      properties: properties.join(''),
      isWhole,
      set,
      ...(attribute !== undefined && { attributes: { [settings.attribute]: attribute } }),
      ...(base && { base }),
      styles: collectStyleTexts(cache, others),
      ...(cache.nonce !== undefined && { nonce: cache.nonce }),
    }
  }

  // Whether a set that was given its default is registered: it is not replaced by one that was given none.
  let hasPageSet = false

  /**
   * Tells the engine the set of the page: `resolved`, the set with its default, else, while none is
   * registered, `draft` with the implicit default of an outermost provider (which a provider given none may be).
   */
  const registerPageSet = (draft: ThemeSetDraft, resolved: ThemeSetSettings | undefined): void => {
    if (resolved !== undefined) {
      hasPageSet = true
      engine.registerThemeSet(resolved)
    } else if (!hasPageSet) {
      const implicit = readImplicitDefault(draft.names, draft.system)
      engine.registerThemeSet(completeThemeSet(draft, implicit))
    }
  }

  // What `describe` made, for each theme object and the props that change it, while the base theme is the same.
  const described = new WeakMap<
    object,
    Map<string, { base: T | undefined; tokens: SentTokens; theme: ScopeTheme }>
  >()
  const readDescription = (
    given: DeepPartial<T>,
    props: WebThemeProviderProps<T>,
    isFirst: boolean
  ): ScopeTheme => {
    const { colorScheme, className, as } = props
    const key = [colorScheme, className, as, isFirst].join('|')
    const known = described.get(given) ?? new Map()
    described.set(given, known)
    let made = known.get(key)
    if (made === undefined || made.base !== engine.givenTheme || made.tokens !== readSentTokens()) {
      const theme = describe(given, props, isFirst)
      made = { base: engine.givenTheme, tokens: theme.tokens, theme }
      known.set(key, made)
    }
    return made.theme
  }

  return function ThemeProvider(
    props: WebThemeProviderProps<T> | WebThemeSetProviderProps<T, string>
  ): ReactElement | Promise<ReactElement> {
    // Every build throws for a set that cannot be one. Whether `switchKey` is on the outermost provider
    // only the tree tells: `ProviderScope` checks it. A follower given no `defaultTheme` is a draft here: the
    // switch above is seen in the tree too, where `ProviderScope` takes its default.
    const settings = readThemeSetDraft(props as ThemeSetProps, { isOutermost: false })
    const resolved =
      settings?.defaultTheme === undefined ? undefined : completeThemeSet(settings, undefined)
    const { theme, isRoot, children } = props as WebThemeProviderProps<T>
    const resolve = (input: unknown) =>
      resolveThemeInput(input as ThemeInput<T>, readBaseTheme(), engine.guardTheme)
    const givens = settings && mapNames(settings, (props as ThemeSetProps).themes, resolve)
    // A draft has no default name yet: the first name stands in, and `ProviderScope` reads the default's theme
    // from what it sends of each name.
    const defaultName = resolved && readDefaultName(resolved)
    const given = givens ? givens[defaultName ?? settings.names[0]] : resolve(theme)
    // The first provider of the request sends the stamp, and its theme gives the shape of the view of
    // function styles where the style has no base theme.
    const slot = readFirstSlot()
    const isFirst = !slot.isSet
    if (isFirst) {
      slot.isSet = true
      slot.current = given
    }
    // The first provider of a request is the page's: the conditions that this build compiles read its set.
    if (settings !== undefined && isFirst) registerPageSet(settings, resolved)
    const stamped = isFirst ? [createStampElement(engine.cache)] : []
    const plain = readPlain(given)
    // A root provider renders no element: the app puts the class on an ancestor, and the rules it made are sent.
    if (isRoot) {
      const ids = engine.findThemeIds(given).join(' ')
      return withNonce(readNonce(), (nonce) => {
        const made = sendStyles(collectStyleTexts(engine.cache, ids), nonce)
        const scope = createElement(ProviderScope, { prefix, given: plain }, children)
        return createElement(Fragment, null, ...stamped, ...made, scope)
      })
    }
    if (settings !== undefined && givens !== undefined) {
      const plains = mapNames(settings, givens, readPlain) as Record<string, object>
      const description = describeSet(
        settings,
        plains,
        givens,
        props as WebThemeSetProviderProps<T, string>
      )
      const chosen = (props as WebThemeSetProviderProps<T>).choices
      return withNonce(readNonce(), (nonce) =>
        createElement(
          Fragment,
          null,
          ...stamped,
          createElement(
            ProviderScope,
            {
              prefix,
              given: plain,
              theme: withThemeNonce(description, nonce),
              ...(typeof theme === 'string' && { controlled: theme }),
              ...(chosen !== undefined && { choices: chosen }),
            },
            children
          )
        )
      )
    }
    const description = readDescription(given, props as WebThemeProviderProps<T>, isFirst)
    return withNonce(readNonce(), (nonce) => {
      const scope = createElement(
        ProviderScope,
        { prefix, given: plain, theme: withThemeNonce(description, nonce) },
        children
      )
      return createElement(Fragment, null, ...stamped, scope)
    })
  }
}
