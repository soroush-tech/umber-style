// A namespace import: the server build of React has no hooks and no `createContext`, and a server that
// loads the server build of this package with no bundler still loads this module. So nothing here calls
// React when the module loads.
import * as React from 'react'
import { type DeepPartial, type TokenOptions } from '@umber-style/core'
import {
  readSharedState,
  type ThemeScopeValue,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import { mergeCrossed } from './crossedTheme'
import { useHydrationValue } from './hydratedContext'
import type { ThemeSet } from '../themeTypes'

/** What a provider tells the components below it about itself, for its engine. */
export interface ProviderMark {
  /** The mark of the provider's first render, which the render of a hydration below reads (`useProviderMark`). */
  readonly rendered?: Omit<ProviderMark, 'rendered'>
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

/** The mark of `key`, but in the render of a hydration the one that its provider rendered first. */
export function useProviderMark(marks: ProviderMarks, key: unknown): ProviderMark | undefined {
  const mark = marks.get(key)
  const first = mark?.rendered
  const hasChanged = first && (first.scope !== mark?.scope || first.nested !== mark?.nested)
  return useHydrationValue(mark, hasChanged ? first : mark)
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
export const unbased = readSharedState('react.unbased-themes@1', () => new WeakSet<object>())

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
