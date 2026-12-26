import type { Cache, CacheOptions, Sheet, StyleOptions } from '../cacheTypes'
import type { SheetEntry } from '../sheet'
import type { CompileContext, StyleObject } from '../style'
import type { ContentMemo } from './contentMemo'

/** The cascade layers of a cache, from the lowest priority to the highest. */
export const RULE_LAYERS = ['theme', 'global', 'components', 'overrides'] as const

/** The start of every variable name, and of the ids that mark a used variable. */
export const VARIABLE_START = '--'

/** A theme class that a pruning cache has registered. */
export interface ThemeEntry {
  /** Every variable of the theme class. */
  declarations: Readonly<Record<string, string>>
  /** The color-scheme declaration, or ''. */
  schemeText: string
  /** Whether a server render already sent the rule of this class (its color-scheme and the variables used then). */
  isSent: boolean
  /** Whether a first rule was written. */
  isStarted: boolean
  /** The variables written so far. */
  written: Set<string>
  /** The text of those variables. */
  variables: string
  /** Where the rule of the class is in the sheet, when the sheet can replace it. */
  index: number | undefined
  /** The rules written for the class. */
  rules: readonly string[]
}

/** One rule of a root theme or of a theme set: where it applies, the variables it declares and its color-scheme declaration. */
export interface RootBlock {
  /** The selector of the rule. */
  selector: string
  /** The at-rule preludes the rule sits in, the outermost first: `@media ...`, `@scope ...`. */
  wraps: readonly string[]
  declarations: Readonly<Record<string, string>>
  /** The color-scheme declaration, or ''. */
  schemeText: string
}

/** A root theme or a theme set that the cache was given: its rules, one block each. A root theme alone is one block, `:where(:root)`. */
export interface RootTheme {
  blocks: readonly RootBlock[]
}

/** The root theme or the theme set that is in the sheet: which one, the variables written, and where its rules are. */
export interface RootEntry {
  id: string
  written: Set<string>
  /** Where each rule is in the sheet, while it is there. */
  indexes: number[]
  /** Whether only a render declared it (never the app): a page's CSS holds it when the page renders it. */
  isRendered: boolean
}

/**
 * A class that `cssWith` made of class names alone, and what it was made from: the names, and the style
 * of each in `registered` at that time (undefined for a name that is not registered). While each name
 * still has that same style and the class is written, the same names make the same class, so it is not
 * merged, compiled and hashed again.
 */
export interface MergeMemo {
  readonly names: readonly string[]
  readonly sources: readonly (StyleObject | undefined)[]
  /** The merged style, which `registered` holds for the class. */
  readonly merged: StyleObject
  readonly className: string
  /** What `cssWith` returned: the names that pass through, then the class. */
  readonly result: string
}

/** The style options that a compile of a cache uses, every one set, with what is made from them once. */
export interface WrittenAs extends Required<StyleOptions> {
  /** What the compiler is given for the rules a class is named from: no prefixed form, so that the name is the same with them or without. */
  readonly naming: CompileContext
  /** What the compiler is given for a text that nothing writes. */
  readonly plain: CompileContext
  /** What the compiler is given for rules that are written: what value repair leaves is reported. */
  readonly reported: CompileContext
  /** Makes an entry of another cache one of this cache, written with these options. */
  readonly adopt: (entry: SheetEntry) => SheetEntry
  /** The merges of class names alone made with these options, by `readMergeKey`, oldest first (see `MergeMemo`). */
  readonly merges: Map<string, MergeMemo>
  /**
   * The class of each merged style made of style objects alone, by its layer, `after` and contents (see
   * `contentMemo.ts`). Made when the memo of the cache is on, at the start or at the first call after
   * `setStyleMemo(true)`, and kept when it is turned off; none with the development checks, which check
   * every call. `registerThemeSet` with another set empties it, as it does `merges`; with value repair,
   * whose compile reads the declared values of the tokens too, `registerValues` empties it.
   */
  contents: ContentMemo | undefined
}

/** Global rules held, by id, in the order they were inserted: how many hold them, and where they are. */
export interface GlobalEntry {
  count: number
  /** How many of the insertions that hold the set are for the app (not `isRendered`): while there is one, the set is part of every page. */
  appCount: number
  rules: readonly string[]
  animations: readonly string[]
  /** Where each rule this cache wrote is in the sheet. */
  indexes: number[]
  /** The browser's object of each rule that was taken over from the page (undefined where it cannot be told); none when the rules were written. */
  pageRules: readonly (CSSRule | undefined)[] | undefined
}

/** A class that elements hold (see `cssHeld`): how many, and where its rules are. */
export interface HeldEntry {
  count: number
  /** Where each rule this cache wrote is in the sheet; none when the rules are the page's. */
  indexes: number[]
  /** How many rules the class has, when they are the page's (a server render): none were written. */
  pageRules: number | undefined
  /** The `hold` of the class, the same function while the class lives, so that a binding can compare it. */
  hold: () => () => void
}

/** What the members of a cache share: what is written, what the page has, and the checks. The files of this folder each take a part of it. */
export interface CacheState {
  readonly prefix: string
  readonly suffix: string
  readonly hasLabels: boolean
  readonly hasLayers: boolean
  readonly hasPruning: boolean
  /** The document the cache serves: that of its sheet, else the global one where there is one. */
  readonly page: Document | undefined
  readonly sheet: Sheet
  readonly onInsert: CacheOptions['onInsert']
  /** With the development checks, what tells a problem once; none without them. */
  readonly warnValue: ((key: string, message: string) => void) | undefined
  /** Asks for the development check of the page, where there is one. */
  readonly checkLater: ((rules?: readonly string[]) => void) | undefined
  readonly layerOrder: string
  readonly layerOrderId: string
  // The ids of what is written, or was found on the page: class names, the layer order, `@property` rules.
  readonly insertedIds: Set<string>
  /** The rules written under each id. */
  readonly insertedRules: Map<string, readonly string[]>
  readonly used: Set<string>
  // The variables that were marked from outside the engine's own rules: always part of a page's themes.
  readonly pinned: Set<string>
  // The theme classes that the page has rules for, and the variables each of them declares there.
  readonly pageThemes: Map<string, Set<string>>
  // The class a props class was made after (its base class), by class name.
  readonly afters: Map<string, string>
  readonly registered: Map<string, StyleObject>
  readonly entries: Map<string, SheetEntry>
  // Pruning: each registered theme class, with what it declares and what of that is written.
  readonly themes: Map<string, ThemeEntry>
  // Every root theme and every theme set given, by id.
  readonly roots: Map<string, RootTheme>
  // The theme sets of nested providers that are in the sheet, by id: kept for good, like theme classes.
  readonly sets: Map<string, RootEntry>
  /** The variables of each theme class and root theme. */
  readonly themeNames: Map<string, readonly string[]>
  // The full rules of each theme class and root theme asked for (`getFullRules`), by id.
  readonly fullThemeRules: Map<string, readonly string[]>
  // The animation names that the rules of each class use.
  readonly animations: Map<string, readonly string[]>
  readonly globals: Map<string, GlobalEntry>
  // The global rules of the page by their text, each with the browser's object of the rule when it can be told.
  readonly pageGlobals: Map<string, (CSSRule | undefined)[]>
  readonly held: Map<string, HeldEntry>
  // The held classes to remove after the delay, if nothing holds them then.
  readonly releasing: Set<string>
  /** The `@property` rule of each registered variable. */
  propertyRules: Readonly<Record<string, string>>
  /** The theme that steps written as a function of the theme are resolved against. */
  readKeyframesTheme: (name: string) => unknown
  /** The root theme that is in the sheet. */
  root: RootEntry | undefined
  // The root rules that a server render left in the page, each with the browser's object of the rule when it can be told.
  pageRoots: (CSSRule | undefined)[]
  // Reads the style elements that arrived on the page and that the watch has not reported yet; nothing to read without a page.
  readArrived: () => void
  /** The style options of the cache itself. */
  readonly own: WrittenAs
  /** The cache this state is that of: a view of it with other style options shares this state. */
  readonly readCache: () => Cache
}
