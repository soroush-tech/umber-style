import type { PageDocument } from './domTypes'
import type { GlobalStyleObject, SheetEntry } from './sheet'
import type { RULE_LAYERS } from './cache'
import type { StyleObject, ThemeSetScope, WebStyleObject } from './style'

/**
 * The options of a cache that describe how the author wrote a style, and so how its declarations are
 * written: an engine keeps its own over a cache it is given (`Cache.withStyleOptions`), where the other
 * options of the cache (the names, the layers, the sheet) are the cache's.
 */
export interface StyleOptions {
  /** Whether an `alpha()` value gets a fallback declaration before its color-mix() value (`CacheOptions.hasColorFallbacks`). */
  hasColorFallbacks?: boolean
  /** Whether the string forms of token maths that are never valid CSS are rewritten (`CacheOptions.hasValueRepair`). */
  hasValueRepair?: boolean
  /** Whether a declaration that a supported browser needs in a prefixed form gets that form first (`CacheOptions.hasVendorPrefixes`). */
  hasVendorPrefixes?: boolean
}

/** The options of `createCache`: the names it makes, the layers, the checks, and where its rules go. */
export interface CacheOptions {
  /** First part of every class name. Default 'css'. Must match /^[a-z][a-z0-9-]*$/ or createCache throws. */
  prefix?: string
  /** Appended to every class name. Default ''. */
  suffix?: string
  /** Whether a style's label is part of its class name. Default true. */
  hasLabels?: boolean
  /** Whether every rule goes into a cascade layer (`<prefix>-theme`, `-global`, `-components`, `-overrides`). Default true. */
  hasLayers?: boolean
  /**
   * Whether a theme class declares only the variables that rules refer to (and those marked with
   * `markUsed`), appending more as rules come in. Default true. Without it, a theme class declares every token.
   */
  hasPruning?: boolean
  /**
   * Whether a property whose value is `alpha()` gets two declarations, the fallback first (rgba() for a
   * literal colour, else the colour itself) and then the color-mix() value, for a browser without
   * color-mix(). Default true. Without it only the color-mix() value is written.
   */
  hasColorFallbacks?: boolean
  /**
   * Whether the string forms of token maths that are never valid CSS are rewritten in each value: a
   * reference followed by two hex digits (`var(--x)1F`) as `alpha()` writes it, a minus before a
   * reference (`-var(--x)`) as `negate()` writes it, and a reference followed by `ms` or `s` as a
   * `calc()` of a time. Custom properties are left alone. Default false.
   */
  hasValueRepair?: boolean
  /**
   * Whether a declaration that a supported browser still needs in a prefixed form is written after that
   * form, in the same rule: `user-select:none` as `-webkit-user-select:none;user-select:none;` (the
   * table is `PREFIXED_FORMS`, `docs/browser-support.md`). A form the style declares itself is not written
   * again. The class name does not depend on it. Default true; false writes the standard declarations only.
   */
  hasVendorPrefixes?: boolean
  /**
   * Whether a style written with `when()` or `whenScheme()` is scoped with `@scope`, so that it follows the
   * nearest theme. Default true. Without it the rule is the plain descendant form `:where(.theme) .class`,
   * which also matches below a nested theme, and so is wrong for nested themes. A browser without `@scope`
   * drops the scoped rules and keeps the rest.
   */
  hasScope?: boolean
  /**
   * Whether a styled component's style list is split by position into a base class (the plain objects
   * before the first function, made once) and a props class (the rest, made for each render), both in the
   * `components` layer. Default true. Without it the whole list is one class, as before. The cache only
   * holds the option; the engine's `createStyler` reads it.
   */
  hasBaseClass?: boolean
  /**
   * Whether the cache runs the development checks, and warns once for each problem found: in a browser it
   * checks the page (`findMissingStyles`: an engine class that has no rule, a variable that has no value;
   * `CSS.supports`: an inserted declaration that the browser does not support), throttled, after the first
   * render and when rules are inserted; anywhere, it checks each value of a class or of global styles that
   * no CSS property takes (`findInvalidValues`). Default: on in development (`process.env.NODE_ENV` is
   * `development`), with or without a `document` (the page is checked only where there is one); `true` turns them on in a test run too.
   */
  hasDevChecks?: boolean
  /**
   * Whether the cache remembers the class of a style by its contents, so that the same contents in a new
   * object (a style function's result on each render) are not compiled and hashed again. The class, the
   * rules and their order are the same with it or without it. It covers style objects alone whose values
   * are strings and numbers, at any depth of nesting; anything else takes the full path, and so does
   * every call with the development checks on. With value repair it is emptied whenever the declared
   * values of the tokens change (`registerValues`). A style is remembered the second time its class is
   * made; the memo holds at most `CONTENT_STEP_LIMIT` steps for each set of style options, and is
   * emptied when full. Default false; `Cache.setStyleMemo` changes it later (`docs/options.md`).
   */
  hasStyleMemo?: boolean
  /** A short text that stands for the token options (modes, raw and length keys, registered tokens), for the stamp that the server writes and the browser compares. The engine gives it; '' when none. */
  tokenSignature?: string
  /**
   * Whether the DOM sheet that the cache makes writes its rules with `insertRule` into one style element,
   * which leaves its text empty, rather than each rule as the text of a style element of its own, readable
   * through `textContent` (see `DomSheetOptions`). Default: true when `process.env.NODE_ENV` is
   * `production` and where there is no `process`, false otherwise. Not read when a `sheet` is given. The
   * one boolean option without `is` or `has`: it is the name that apps already pass.
   */
  speedy?: boolean
  /** Where rules go. Default: a DOM sheet when `document` exists, otherwise an in-memory one. */
  sheet?: Sheet
  /**
   * The nonce of a content security policy that allows style elements by nonce (`style-src 'nonce-...'`):
   * set on the style element that the cache makes for its own sheet, and written by `createStyleTag`,
   * `extractPageStyles`, the server package and the bindings into the style elements they make from the
   * cache. It is never part of a rule, a class name or the stamp of the options. Not read when a `sheet`
   * is given: give it to `createDomSheet` then.
   */
  nonce?: string
  /**
   * Called after each group of rules the cache writes to its sheet, with a name for the group and its
   * CSS text as written: the layer order statement (`<prefix>-layers`), a class, a theme class (each time
   * variables are added to it, the first time under the class name, later under `<class>-<hash>`), a set
   * of global rules (its id), a `@keyframes` rule (`@keyframes:<name>`) and a `@property` rule
   * (`@property:<variable>:<hash>`). Rules that the page has, and so are not written, are not reported.
   */
  onInsert?: (name: string, css: string) => void
}

/** A part of the CSS of a page, and the ids it covers. */
export interface PagePart {
  /** The CSS text of the part. */
  css: string
  /** What the rules of the part stand for: class names, or theme classes and global ids. */
  ids: string[]
}

/** The CSS of a page in two parts, which make `extractPage` when joined in this order. */
export interface PageParts {
  /** What no class of the page stands for: the layer order, the `@property` and `@keyframes` rules, the theme classes and the global rules; its ids are the theme classes and the global ids. */
  global: PagePart
  /** The rules of the classes of the page; its ids are the classes. */
  classes: PagePart
}

/** What `extractPage` is told besides the classes of the page. */
export interface PageExtractOptions {
  /** Theme classes to include although no element has them (the themes the page offers for switching). */
  themes?: Iterable<string>
  /** Animation names (`keyframes` results) to include although no class of the page uses them. */
  animations?: Iterable<string>
  /** Keys of the `<style href precedence>` elements that the document carries already (classes, theme classes, animation names, ids of global rules): their rules are left out. */
  carried?: ReadonlySet<string>
  /**
   * The ids that the page names in markers, with no style element: the sets of global rules (the markers
   * of `Global`) and the root theme (the marker of the outermost provider under a cache provider). A set
   * that a component inserted (`isRendered`) is part of a page only when the page carries it or names it
   * here; a set inserted for the app is part of every page. A root theme named here is the page's, found
   * by id, whichever root the cache holds now.
   */
  rendered?: ReadonlySet<string>
  /**
   * The ids of the root themes that the render of the page declared (what a render context recorded). With
   * it the page holds exactly these root themes, whichever root the cache holds now; without it the page
   * holds the root theme in the sheet (the one declared last), by the rules of `RootInsertOptions`.
   */
  roots?: ReadonlySet<string>
}

/** How `insertRoot` and `insertRootSet` write a root theme. */
export interface RootInsertOptions {
  /**
   * Whether a render declared the root theme (the outermost provider of a server render), so that it
   * belongs to the page that renders it: a page's CSS (`extractPage`) holds it only when the page carries
   * its style element (`carried`). Default false: a root theme declared for the app, which is part of every
   * page while it is the root theme.
   */
  isRendered?: boolean
}

/** How `insertGlobal` writes a set of global rules. */
export interface GlobalInsertOptions {
  /**
   * Whether a component rendered the set (`Global`), so that it belongs to the pages that render it: a
   * page's CSS (`extractPage`) holds it only when the page carries it or names it in `rendered`. Default
   * false: a set inserted for the app, which is part of every page while it is held.
   */
  isRendered?: boolean
}

/** Where a cache writes its rules: a style element of a document (`createDomSheet`) or memory (`createMemorySheet`). */
export interface Sheet {
  /** Appends one rule, as text. */
  insert(rule: string): void
  /** Every rule inserted so far and not removed, in order. */
  readonly rules: readonly string[]
  /** Replaces the rule inserted at `index` of `rules`; a sheet that cannot (a DOM sheet, in either way of writing) has none, and the cache appends instead. */
  replace?(index: number, rule: string): void
  /**
   * Removes the rule at `index` of `rules`: the rules after it move down by one, in `rules` and in what
   * the sheet holds. A sheet without it keeps every rule: global rules that are released then stay, and
   * count as written, and every class is permanent (see `Cache.cssHeld`).
   */
  remove?(index: number): void
  /**
   * The document whose style elements hold the rules (`createDomSheet` gives the document of its
   * container). The cache reads that document: the style elements a server left there, the stamp of its
   * options, and in development the check of the page. None for a sheet in memory: the cache then reads
   * the global `document`, where there is one.
   */
  readonly document?: PageDocument
}

/** The rules of one set of global styles, resolved for a theme. */
export interface GlobalRules {
  /** `<prefix>-global-<hash>`, a hash of `rules`: equal rules have an equal id. A style element that holds them is keyed by it. */
  readonly id: string
  /** The rules, each in the `global` layer when the cache has layers. */
  readonly rules: readonly string[]
  /** The animation names (`keyframes` results) that the rules use, whose `@keyframes` rules are written with them. */
  readonly animations: readonly string[]
}

/** One of the cascade layers of a cache, without its prefix. */
export type RuleLayer = (typeof RULE_LAYERS)[number]

/** The layers that a class can be made in: the styles of a component, and what is given to it from outside. */
export type ClassLayer = 'components' | 'overrides'

/**
 * What a class is made from: a style object, a sheet entry, a class name, a falsy value that is left out,
 * or a list of them, nested to any depth, read in order as if its items were given one by one.
 */
export type ClassValue =
  | WebStyleObject
  | SheetEntry
  | string
  | null
  | undefined
  | false
  | readonly ClassValue[]

/** How `cssWith` makes a class, beyond what is in it. */
export interface ClassOptions {
  /** The layer of the class. Default `components`. */
  layer?: ClassLayer
  /** A label for the class, written first: the labels of the values are joined after it (`Typography-Link`). */
  label?: string
  /**
   * A class of this cache that is written before this one, and that this one is only used with (the base
   * class of a component, for its props class). It is part of the name, so that the same styles after two
   * different classes are two classes, each written after its own; and a sheet entry is merged in, never
   * used as it is, because its own class may have been written before `after`.
   */
  after?: string
  /**
   * The classes that the element of this class already has, under it. A composing value among the values
   * (`markValue`) is given what they compile to (`carry`). The stylers give it for a props class and for the
   * class of `style` and `className`.
   */
  carries?: string
}

/** A class that elements hold while they use it (see `Cache.cssHeld`). */
export interface HeldClass {
  /** The class names, as `cssWith` returns them. */
  readonly className: string
  /**
   * Counts one element that uses the class, and returns the function that lets it go (once; a second
   * call does nothing). The same function for every element while the class lives. Undefined when the
   * class is not held: it stays for good.
   */
  readonly hold: (() => () => void) | undefined
}

/** One rule of a theme set: the variables it declares, where they apply, and its color-scheme. */
export interface ThemeBlock {
  /** The selector of the rule. */
  readonly selector: string
  /** The at-rule preludes the rule sits in, the outermost first: `@media ...`, `@scope ...`. */
  readonly wraps?: readonly string[]
  /** Every variable of the block. */
  readonly declarations: Readonly<Record<string, string>>
  /** The color-scheme the rule sets. */
  readonly colorScheme?: string
}

/** The cache of an engine: it makes class names, writes their rules once, and gives the CSS of a page. */
export interface Cache {
  /** The first part of every class name and variable it makes (`CacheOptions.prefix`). */
  readonly prefix: string
  /** Whether rules go into cascade layers. */
  readonly hasLayers: boolean
  /** The nonce that the style elements made from this cache carry (`CacheOptions.nonce`), or undefined. */
  readonly nonce?: string
  /** The document the cache serves: that of its sheet, else the global one; none on a server. */
  readonly document?: PageDocument
  /** The statement that declares the layers in order, `@layer <prefix>-theme,...;`, or '' without layers. It is the first rule of the sheet. */
  readonly layerOrder: string
  /** The style object of each class this cache made, by class name. */
  readonly registered: ReadonlyMap<string, StyleObject>
  /**
   * One class for all of `values`: style objects, and class names this cache made (resolved back
   * to their styles), merged left to right so the last wins; their labels are joined in that order
   * (see `mergeStyles`). Other class names pass through in front of it. Returns '' when there is
   * nothing. The class is in the `components` layer.
   */
  css(...values: ClassValue[]): string
  /** `css`, with the layer of the class given: `overrides` for what a component is given from outside. */
  cssIn(layer: ClassLayer, ...values: ClassValue[]): string
  /**
   * `cssIn` with more to say about the class (see `ClassOptions`). When `values` is exactly one sheet
   * entry (and class names that are not the cache's) and there is no `after`, no class is made: the class
   * of the entry for that layer is used, and written if it was not.
   */
  cssWith(options: ClassOptions, ...values: ClassValue[]): string
  /**
   * `cssWith` for a class that lives only while elements use it: what a styled component is given as a
   * plain object in `style`, so that a value that changes leaves no class behind. The class is written
   * now, as `cssWith` writes it, and `hold` counts each element that uses it. When the count falls to
   * zero, the class is removed after one macrotask (a `setTimeout` of 0), unless it is held again
   * before: its rules leave the sheet, and the class is forgotten (`registered`, `extract`), so the same
   * styles later write it again. A class that is not held within that delay is removed too, so a render
   * that never commits leaves nothing; `hold` writes the class again when it was removed meanwhile.
   *
   * A class that a server render left on the page is taken over: it is not removed before it was held,
   * and at the last release its rules are deleted from the page, unless they cannot all be found there
   * (then they stay). Permanent, with no `hold`: the class of one sheet entry given alone, a class that
   * `cssWith` or an entry made (one that `cssWith` makes later becomes permanent), and every class when
   * the sheet has no `remove`.
   */
  cssHeld(options: Omit<ClassOptions, 'after'>, ...values: ClassValue[]): HeldClass
  /** The entry of a style: its class names are worked out now and their rules are written when the entry is first used, in the layer of how it is used. */
  createEntry(style: WebStyleObject): SheetEntry
  /** The entry that `createEntry` made, by the class name it has when used on its own, for a framework that merged entries into one object. */
  findEntry(className: string): SheetEntry | undefined
  /**
   * This cache's entry for the style of `entry`: `entry` itself when this cache made it (or no cache did:
   * it is only a name), else an entry of this cache for the same style, made once for each entry, so that
   * its rule is written here and not in the cache that made `entry`. The cache does this itself for every
   * entry it is given; a binding calls it for entries that it hands on (a sheet under a cache provider).
   */
  adoptEntry(entry: SheetEntry): SheetEntry
  /** Whether a component's styles are split into a base class and a props class. */
  readonly hasBaseClass: boolean
  /** Whether the development checks are on: given, or by default in development. An engine checks what its style functions return when they are. */
  readonly hasDevChecks: boolean
  /**
   * Inserts `rules` once under `id`; returns whether it inserted them. With a `layer` (and layers on)
   * each rule is wrapped in it. Without one the rules are written as they are, outside every layer:
   * the place of an at-rule that is not a layer's to hold, such as `@property`.
   */
  insertOnce(id: string, rules: readonly string[], layer?: RuleLayer): boolean
  /** The rules this cache inserted under `id` (a class name), or none: for a style element that a server component renders. */
  getRules(id: string): readonly string[]
  /** Whether conditional rules are written with `@scope`. */
  readonly hasScope: boolean
  /** Whether theme classes declare only the variables in use. */
  readonly hasPruning: boolean
  /** The names of the variables that rules refer to, or that were marked: the only ones a pruned theme class declares. It only grows. */
  readonly usedVariables: ReadonlySet<string>
  /** Marks variables as used, plus those that the values of themes refer to, and declares them in every theme class that has them. Does nothing without pruning. */
  markUsed(names: Iterable<string>): void
  /**
   * Registers a theme class: `declarations` are all its variables, `colorScheme` is set by its rule.
   * Only the used variables are written, more when they become used; the class itself always exists.
   * Does nothing for a class that is already there.
   */
  insertTheme(
    className: string,
    declarations: Readonly<Record<string, string>>,
    colorScheme?: string
  ): void
  /**
   * Makes the root theme `id` (`<prefix>-root-<hash>`, with `declarations` and `colorScheme`) the one
   * declared on the document root: one rule `:where(:root){...}` in the theme layer. Its specificity is
   * 0, so a theme class on `<html>` wins over it. With pruning only the used variables are written, more
   * as they become used. Another id replaces the rule (removed where the sheet can remove it, else
   * written again after it), and in a browser the root rules that a server render left in the page are
   * removed the first time; the same id again does nothing. Every id given is kept for `getFullRules`.
   */
  insertRoot(
    id: string,
    declarations: Readonly<Record<string, string>>,
    colorScheme?: string,
    options?: RootInsertOptions
  ): void
  /**
   * Makes the theme set `id` the root theme, as `insertRoot` makes one: the rules of `blocks` together, in
   * the theme layer (one `@layer` rule, or one rule for each block without layers). Each block declares
   * its own variables, pruned to those in use like a root theme, and grows with them. The same id again
   * does nothing; another id replaces the rules of the one before.
   */
  insertRootSet(id: string, blocks: readonly ThemeBlock[], options?: RootInsertOptions): void
  /**
   * Registers the theme set `id` of a nested provider: its blocks are the rules of one theme class, in the
   * theme layer, pruned like a theme class. It is kept for good; the same id again does nothing.
   */
  insertThemeSet(id: string, blocks: readonly ThemeBlock[]): void
  /**
   * Tells the cache which theme set the page has (the outermost provider's), replacing the one it knew: a
   * `when(name)` or `whenScheme()` style that is compiled afterwards also reads the attribute of the set, the
   * color scheme of each name, and what the page shows while it has no attribute. A style compiled before
   * keeps its rules, so a provider declares its set before its subtree renders.
   */
  registerThemeSet(scope: ThemeSetScope): void
  /**
   * Gives the cache the `@property` rule of each registered variable, by variable name (`createTokens`
   * makes them), replacing those it had. A rule is written once, outside every layer, when its variable
   * is first used (at once for a variable that is used already, or when there is no pruning); a rule
   * that is the same as a written one, or that a server render sent, is not written again.
   */
  registerProperties(rules: Readonly<Record<string, string>>): void
  /**
   * Gives the cache what reads the declared value of each variable of a theme, by name (the engine gives
   * those of its base theme), adding to those it has: value repair reads the unit of a token from it, so
   * that `var(--x)px` is the reference alone when `--x` is declared in px. `read` is called the first time
   * value repair needs a value, and only then. The repaired values and the classes that the memos of
   * contents hold for style options with value repair are forgotten, as they were made with the values
   * of before.
   */
  registerValues(read: () => Readonly<Record<string, string>>): void
  /** Gives the cache the theme that steps written as a function of the theme are resolved against, read for the name of the animation when its `@keyframes` rule is first written (the engine gives its references). */
  setKeyframesTheme(read: (name: string) => unknown): void
  /**
   * Writes the `@keyframes` rule of `name` (a `keyframes` result) now, once, outside every layer: for a
   * use that the cache cannot see in a class. A rule that is written, or that the page has, is not written
   * again. Throws a `TypeError` for a name that `keyframes` did not return.
   */
  insertKeyframes(name: string): void
  /** The animation names (`keyframes` results) that the rules of the class `className` use. */
  getAnimations(className: string): readonly string[]
  /**
   * The rules of global styles for this cache (see `globalStyles`), with their id and the animations they
   * use; nothing is written. Throws a `TypeError` for styles that are not an object, and for a key that
   * holds no style.
   */
  compileGlobal(styles: GlobalStyleObject): GlobalRules
  /**
   * Writes global rules into the `global` layer (outside every layer without layers), after the
   * `@keyframes` rules of the animations they use, and returns the function that releases them. Rules of
   * one id are written once and counted: each insertion adds one, each release takes one, and at none the
   * rules are removed from the sheet (the `@keyframes` rules stay). Rules that the page has (a server
   * render) are taken over, not written, and removed from the page when released; the style elements
   * that arrived since the page was last read are read first. Rules that cannot be removed (a sheet
   * without `remove`, rules of the page whose place the browser does not show) stay. `options` says whether
   * a component rendered them, which decides the pages they are part of (see `extractPage`).
   */
  insertGlobal(global: GlobalRules, options?: GlobalInsertOptions): () => void
  /** `getRules` with every declaration of a theme class, used or not, after the `@property` rules of the registered variables it declares: for a style element that is sent before the rules that use the class. */
  getFullRules(id: string): readonly string[]
  /** The CSS inserted so far and not removed, and the ids it covers (class names, then the global rules held, then the used variables): all of the cache, whatever page asked for it. See `extractPage` for one page. */
  extract(): { css: string; ids: string[] }
  /**
   * The CSS that one page needs, decided from the class names it holds and not from what the cache holds,
   * except for the global rules, which no class stands for: the layer order statement; the `@property`
   * rules of the variables in use; the `@keyframes` rules that the page's classes and the global rules use
   * (and `options.animations`), by name; the rule of the root theme that is in the sheet (the one
   * `insertRoot` was given last, when it was declared for the app, or a render declared it and the page
   * carries it), then each theme
   * class (of the page, and `options.themes`), each with only
   * the variables the page's rules and the global rules use (all that they refer to, through the values
   * of the themes too, and the variables marked with `markUsed`) and its color-scheme; the global rules of
   * the page, in the order they were inserted: every set held for the app, and a set that a component
   * rendered when the page carries it or names it in `options.rendered`; and the rules of the classes, in
   * an order that depends on the classes only: by name, the props classes after all others.
   * Names the cache made no rules for are ignored. It reads the cache and changes nothing, so pages
   * rendered at once, or in any order, get the same CSS.
   */
  extractPage(
    classNames: Iterable<string>,
    options?: PageExtractOptions
  ): { css: string; ids: string[] }
  /** `extractPage` in two parts: the rules that no class stands for, and the rules of the classes. */
  extractPageParts(classNames: Iterable<string>, options?: PageExtractOptions): PageParts
  /** The options that change the CSS or the class names, as a short text: the server stamps it on its style output and the browser compares it with its own. */
  readonly fingerprint: string
  /**
   * This cache with other style options (see `StyleOptions`): the same sheet, classes, themes and global
   * rules, and the same everything else, but the declarations of what it compiles are written with these
   * options, an option that is not given keeping the cache's own. The same options give the same object;
   * the options of the cache give the cache itself. What an engine uses over a cache it was given.
   */
  withStyleOptions(options: StyleOptions): Cache
  /**
   * Turns the memo of contents (`CacheOptions.hasStyleMemo`) on or off for the styles resolved after
   * the call, on this cache and every view of it (`withStyleOptions`), whichever of them is asked. The
   * classes and the rules are the same either way, so it may be called at any time, and the stamp of the
   * options does not hold it. With the development checks no memo is used.
   */
  setStyleMemo(hasStyleMemo: boolean): void
}
