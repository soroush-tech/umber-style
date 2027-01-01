import type { Cache, Sheet } from '../cacheTypes'
import type { PageDocument } from '../domTypes'
import type { StyleInput, StylerOptions } from '../types'
import type { MarkedValue } from './markedValue'

/**
 * A declaration that a plugin writes: a property, its value, and, for a declaration that holds only under a
 * condition of the selector of its rule, that condition (`:dir(rtl)`), which the rule's selector is
 * written with.
 */
export type PluginDeclaration = readonly [property: string, value: string, condition?: string]

/** What a plugin returns for a declaration: one in its place, several, or undefined to keep it. */
export type PluginResult = PluginDeclaration | readonly PluginDeclaration[] | undefined

/** What a plugin is told about the cache that asks it for a sheet (`CachePlugin.createSheet`). */
export interface PluginSheetOptions {
  /** The prefix of the cache, the first part of its class names. */
  readonly prefix: string
  /** The nonce given to the cache, or undefined: the nonce of the page is not looked up. */
  readonly nonce: string | undefined
  /**
   * What the sheet calls with a rule that the browser rejected and the message of the browser: it warns,
   * once for each problem. Undefined without the development checks.
   */
  readonly onReject: ((rule: string, message: string) => void) | undefined
}

/** What a plugin is asked for the base class of a component with (`CachePlugin.findBase`). Experimental until 1.0. */
export interface PluginBaseRequest {
  /** The options that the component was made with, the object itself: a key that the engine does not know is still there. */
  readonly options: StylerOptions
  /** The cache that the classes are of. */
  readonly cache: Cache
  /** The styles of the component in order: those of the component it wraps, its label, its own. */
  readonly styles: readonly StyleInput[]
  /** The theme view that the base is for; undefined when no style is a function, as the base is then the same for every view. */
  readonly view: object | undefined
  /**
   * The references of the base theme when `view` is a view of the same contents, else undefined. They are
   * compared when it is called. It throws while there is no base theme.
   */
  readonly readBaseRefs: () => unknown
  /** Makes the class of the styles in front of the index `propsFrom` (of all, with none) as the engine does, and returns it. Every function among them is called with no props. */
  readonly makeBase: (propsFrom?: number) => string
  /** Makes the class of the styles of the wrapped component as the engine does, and returns it. For one whose styles have no function. */
  readonly makeInherited: () => string
}

/** The base class of a component as a plugin gives it (`CachePlugin.findBase`). Experimental until 1.0. */
export interface PluginBase {
  /** The class that the props class is written after. */
  readonly baseClass: string
  /** The classes that an element has in front of its props class, separated by spaces: `baseClass` is the last. */
  readonly leading: string
  /** The index in the styles of the first one that makes the props class; undefined when none does. */
  readonly propsFrom?: number
}

/** A rule of the `components` layer that a server sent in a style element (`CachePlugin.takeServerRules`). Experimental until 1.0. */
export interface PluginServerRule {
  /** The text of the rule, with its layer. */
  readonly text: string
  /** The names of the prefix that its selectors have as classes: that of its class, and those of selectors in its style. */
  readonly classes: readonly string[]
}

/**
 * A plugin of the default style's cache (`configure({ plugins })`): it is given each declaration that the
 * cache writes, after a style object becomes declarations and before they are written as text.
 */
export interface CachePlugin {
  /** The name of the plugin: part of the stamp of the cache's options that a server writes and the browser compares. */
  readonly name: string
  /**
   * The conditions that the plugin puts declarations under, the default first: an animation whose steps
   * hold conditional declarations keeps its name for the default and gets another name for each other
   * condition.
   */
  readonly conditions?: readonly string[]
  /**
   * An at-rule under which the declarations of the default condition are also written in the rule itself,
   * for a browser that cannot match the conditions (`@supports not selector(:dir(ltr))`).
   */
  readonly fallback?: string
  /**
   * What is written for the declaration of `property` (as CSS writes it, `margin-left`): `value` is its text
   * (`4px`), or a marked value with each of its values as text; `selector` is the selector of the rule the
   * declaration is written in (`.c`, `[dir="rtl"] .c`, a step of an animation `50%`), whole, at any nesting.
   */
  declaration(property: string, value: string | MarkedValue<string>, selector: string): PluginResult
  /**
   * The sheet of a cache made with the plugin, or undefined to pass: the plugins are asked in order, and
   * the first sheet returned is the cache's, in place of the one it makes for itself. Asked only where
   * there is a page and the options of the cache have no `sheet`. The `document` of the sheet is `page`,
   * or none. A sheet that writes into style elements marked `data-style` is made with `createDomSheet`:
   * the cache reads any other element with that mark as one that a server sent.
   */
  createSheet?(page: PageDocument, options: PluginSheetOptions): Sheet | undefined
  /**
   * Called once with each cache made with the plugin, on a server too, when the cache is complete and has
   * read its page. Not called for a view of a cache (`Cache.withStyleOptions`), nor for a cache that is
   * given to the engine (its `cache` option, a `CacheProvider`), which was made without the plugin.
   */
  connect?(cache: Cache): void
  /**
   * The base class of a component, or undefined to pass: the plugins are asked in order, the first answer is
   * used, and with none the engine makes the class itself. Asked when an engine first needs the base for a
   * theme view, not for each render, and never with the development checks on. It is asked in every cache
   * that an engine of `configure` works over, also one that `connect` was not called with. The plugin
   * answers for what it gives: the engine does not look whether the classes have rules or are registered.
   * Experimental until 1.0: it may change in any release.
   */
  findBase?(request: PluginBaseRequest): PluginBase | undefined
  /**
   * Called with the rules of the `components` layer in each style element that a server sent, in their
   * order: once for each element of the page while the cache is made, before `connect`, and again for each
   * element that arrives later. An element that a content security policy refused is left out. `sheet` is
   * the sheet of the cache, which tells a plugin whether it is one that it gave (`createSheet`). Called for a
   * cache made with the plugin only, as `connect` is. Experimental until 1.0: it may change in any release.
   */
  takeServerRules?(rules: readonly PluginServerRule[], sheet: Sheet): void
  /**
   * Called in a browser with the choice of a theme switch: after `setTheme` stored or removed it, and at each
   * mount of a provider with a switch that is not controlled. `storageKey` is the `localStorage` key of the
   * switch and `name` the theme name, `'system'` chosen under a named default, or undefined when nothing
   * is chosen. Asked of the plugins of `configure` only, for every style of the program. What it throws is
   * caught, with a warning in development.
   */
  takeThemeChoice?(storageKey: string, name: string | undefined): void
  /**
   * The theme choices that the page being rendered is rendered with: on a server those of its request, in a
   * browser those its server rendered with. By the encoded storage key of each switch (`toChoiceKey`), the
   * name chosen. Undefined where there are none. The providers ask it once, at their first render, for the
   * names they start from; `themeAttributes` of a configuration with such a plugin also puts its `choices` on
   * `<html>`, for the browser. Asked of the plugins of `configure` only: the first answer counts. What it
   * throws is not caught.
   */
  readThemeChoices?(): Readonly<Record<string, string>> | undefined
}

/**
 * The first word of a property's name that is of another family: a shorthand and its longhands that do not
 * start with the same word (`inset` and `left`, `font` and `line-height`, `gap` and `row-gap`).
 */
const FAMILIES: Readonly<Record<string, string>> = {
  top: 'inset',
  right: 'inset',
  bottom: 'inset',
  left: 'inset',
  line: 'font',
  row: 'gap',
  column: 'gap',
  columns: 'gap',
  align: 'place',
  justify: 'place',
  white: 'text',
}

/**
 * The family of a property, the properties that it may override or be overridden by: the first word of its
 * name, without a vendor prefix (`margin` for `margin-top`), or `FAMILIES` of that word. A custom property
 * is a family of its own.
 */
function toFamily(property: string): string {
  if (property.startsWith('--')) return property
  const [word] = property.replace(/^-[a-z]+-/, '').split('-')
  return Object.hasOwn(FAMILIES, word) ? FAMILIES[word] : word
}

/** What the rules of one style hold under conditions. Its maps are made by the first declaration: most rules have none. */
export class ConditionalDeclarations {
  /** The handlers of marked values (`MarkedValue.handler`) that wrote into the rule: their fallback is written like a plugin's. */
  readonly handlers: CachePlugin[] = []
  /** The declarations of each condition, by the condition, in the order they came; undefined with none. */
  declarations: Map<string, string> | undefined
  /** The families of the properties that each condition holds, by the condition. */
  private families: Map<string, Set<string>> | undefined

  /** Writes the declaration `text` of `property` under `condition`. */
  add(condition: string, property: string, text: string): void {
    const declarations = (this.declarations ??= new Map())
    declarations.set(condition, (declarations.get(condition) ?? '') + text)
    const byCondition = (this.families ??= new Map())
    const families = byCondition.get(condition) ?? new Set()
    byCondition.set(condition, families.add(toFamily(property)))
  }

  /**
   * Writes the declaration `text` of `property`, which is in the rule itself, under each condition that
   * holds an earlier declaration of its family too (of any family, for `all`): the rule of a condition
   * comes after the rule, so the earlier declaration would win there.
   */
  repeat(property: string, text: string): void {
    if (this.families === undefined) return
    const declarations = this.declarations as Map<string, string>
    const family = toFamily(property)
    for (const [condition, families] of this.families) {
      if (family === 'all' || families.has(family)) {
        declarations.set(condition, declarations.get(condition) + text)
      }
    }
  }
}

/** What a declaration that the plugins wrote is written into. */
export interface PluginTarget {
  readonly plugins: readonly CachePlugin[]
  /** The selector of the rule the declaration is written in, given to each plugin. */
  readonly selector: string
  /** In development, told of a marked value that no plugin read: its property and its mark. */
  readonly unread?: (property: string, mark: string) => void
  /** The handler of the marked value being written: asked for it when no plugin read it. */
  readonly handler?: CachePlugin
  /** Only the declarations of this condition, written in the rule itself; the others are left out (a `@keyframes` step). */
  readonly condition: string | undefined
  /** Where the declarations of a condition go when `condition` is not given. */
  readonly conditional: ConditionalDeclarations | undefined
}

/** The text of `property: value` under `condition`: in the rule, in `conditional`, or nothing. */
function writeDeclaration(
  property: string,
  value: string | MarkedValue<string>,
  condition: string,
  target: PluginTarget
): string {
  if (typeof value !== 'string') {
    const { handler, conditional } = target
    if (handler === undefined) {
      // A marked value that no plugin read, and has no handler, has no text of its own.
      target.unread?.(property, value.mark)
      return ''
    }
    if (conditional !== undefined && !conditional.handlers.includes(handler)) {
      conditional.handlers.push(handler)
    }
    return applyPlugins(property, value, condition, {
      ...target,
      plugins: [handler],
      handler: undefined,
    })
  }
  const text = `${property}:${value};`
  if (condition === '') {
    target.conditional?.repeat(property, text)
    return text
  }
  if (target.condition !== undefined) return condition === target.condition ? text : ''
  const conditional = target.conditional as ConditionalDeclarations
  conditional.add(condition, property, text)
  return ''
}

/**
 * The text of the declarations that the plugins, from the one at `index` on, make of `property: value`
 * under `condition`: each is given what the one before it returned, and a condition it adds is written
 * after the one the declaration has. Conditional declarations go to `target`.
 */
export function applyPlugins(
  property: string,
  value: string | MarkedValue<string>,
  condition: string,
  target: PluginTarget,
  index = 0
): string {
  const { plugins } = target
  if (index === plugins.length) return writeDeclaration(property, value, condition, target)
  const result = plugins[index].declaration(property, value, target.selector)
  if (result === undefined) return applyPlugins(property, value, condition, target, index + 1)
  const list = (typeof result[0] === 'string' ? [result] : result) as readonly PluginDeclaration[]
  let text = ''
  for (const [name, next, more = ''] of list) {
    text += applyPlugins(name, next, condition + more, target, index + 1)
  }
  return text
}

/** The conditions of `plugins`, each once, in order: the first is the default. */
export function readPluginConditions(plugins: readonly CachePlugin[]): readonly string[] {
  return [...new Set(plugins.flatMap((plugin) => plugin.conditions ?? []))]
}
