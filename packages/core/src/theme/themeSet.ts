import type { ThemeBlock } from '../cacheTypes'
import { hashString } from '../text'
import type { ColorScheme } from '../types'
import { ROOT_SELECTOR } from './theme'
import {
  DEFAULT_THEME_ATTRIBUTE,
  DEFAULT_THEME_STORAGE_KEY,
  SYSTEM_THEME,
  THEME_ATTRIBUTE_PATTERN,
  THEME_NAME_PATTERN,
} from './themeScript'

/** What a provider of a theme set reads from its props, in any binding: `themes` makes the set. */
export interface ThemeSetProps {
  readonly theme?: unknown
  readonly themes?: Readonly<Record<string, unknown>>
  readonly defaultTheme?: string
  readonly mode?: string
  readonly colorScheme?: unknown
  readonly colorSchemes?: Readonly<Record<string, ColorScheme>>
  readonly system?: { readonly light: string; readonly dark: string }
  readonly attribute?: string
  readonly storageKey?: string
  readonly isRoot?: boolean
}

/**
 * A theme set as the engine and the bindings read it: what `themeScript` needs (its shape matches
 * `ThemeScriptOptions`), the color scheme of each name, and `mode` for a nested provider that stays on one name.
 */
export interface ThemeSetSettings {
  readonly names: readonly string[]
  readonly defaultTheme: string
  readonly attribute: string
  readonly storageKey: string
  readonly system: { readonly light: string; readonly dark: string }
  /** The color scheme of each name that has one: from `colorSchemes`, else from the name (`light`, `dark`, and the names `system` picks). */
  readonly colorSchemes: Readonly<Record<string, ColorScheme>>
  /** The name a nested provider stays on, or undefined for one that follows the page. */
  readonly mode: string | undefined
  /** Whether `colorSchemes` was given: a nested provider that follows the page declares color-schemes only then. */
  readonly hasColorSchemes: boolean
}

/** How `readThemeSet` is asked. */
export interface ThemeSetContext {
  /** Whether no provider of the engine is above: `mode` is an error there. */
  readonly isOutermost: boolean
  /** Whether a provider must have `theme` or `themes`: where the type system does not say. */
  readonly isRequired?: boolean
}

/** The color scheme that a name has when `colorSchemes` says nothing: `light` and `dark`, and the names `system` picks for them. */
function readNamedScheme(
  name: string,
  system: ThemeSetSettings['system']
): ColorScheme | undefined {
  if (name === 'light' || name === system.light) return 'light'
  if (name === 'dark' || name === system.dark) return 'dark'
  return undefined
}

/** Throws the `TypeError` of a provider of a set, whose message says what to use. */
function fail(message: string): never {
  throw new TypeError(`ThemeProvider: ${message}`)
}

/** Checks the props that cannot go with `themes`. */
function rejectSetClashes(props: ThemeSetProps): void {
  if (props.theme !== undefined) fail('pass either theme or themes, not both.')
  if (props.isRoot) {
    fail('isRoot cannot be used with themes: put themeClass(theme) on an ancestor for one theme.')
  }
  if (props.colorScheme !== undefined) {
    fail(
      'colorScheme cannot be used with themes: use colorSchemes, one color scheme for each name.'
    )
  }
}

/** Checks that `value` is a name of a theme that a set may hold. */
function checkName(value: string, what: string): void {
  if (!THEME_NAME_PATTERN.test(value)) {
    fail(`${what} "${value}" must be letters, digits, underscores and hyphens.`)
  }
  if (value === SYSTEM_THEME) fail(`"${SYSTEM_THEME}" is the keyword of defaultTheme, not a name.`)
}

/**
 * Reads the props of a provider: undefined for one that has no `themes` (it behaves as it always did),
 * else the settings of its set. Throws a `TypeError` in every build for what cannot be a set: `theme`,
 * `isRoot` or `colorScheme` next to `themes`, a name that is not letters, digits, underscores and hyphens
 * (or is `system`), a `defaultTheme` or `mode` that is not a name of `themes`, `defaultTheme: 'system'` when
 * `themes` lacks a name `system` picks, `mode` on the outermost provider, a bad `attribute`.
 */
export function readThemeSet(
  props: ThemeSetProps,
  { isOutermost, isRequired = false }: ThemeSetContext
): ThemeSetSettings | undefined {
  const { themes, defaultTheme, mode, colorSchemes } = props
  if (themes === undefined) {
    if (isRequired && props.theme === undefined) fail('pass theme or themes.')
    return undefined
  }
  rejectSetClashes(props)
  const names = Object.keys(themes)
  if (names.length === 0) fail('themes must have at least one theme.')
  for (const name of names) checkName(name, 'the name')
  const system = props.system ?? { light: 'light', dark: 'dark' }
  const isSystem = defaultTheme === SYSTEM_THEME
  if (defaultTheme === undefined || (!isSystem && !names.includes(defaultTheme))) {
    fail('defaultTheme must be one of the names of themes, or "system".')
  }
  if (isSystem && !(names.includes(system.light) && names.includes(system.dark))) {
    fail(
      'defaultTheme "system" needs both names of system ("light" and "dark" by default) in themes.'
    )
  }
  if (mode !== undefined) {
    if (isOutermost) fail('mode is for a nested provider: the outermost one follows the page.')
    if (!names.includes(mode)) fail(`mode "${mode}" must be one of the names of themes.`)
  }
  const attribute = props.attribute ?? DEFAULT_THEME_ATTRIBUTE
  if (!THEME_ATTRIBUTE_PATTERN.test(attribute)) {
    fail('attribute must be "data-" and lowercase letters, digits and hyphens.')
  }
  const schemes: Record<string, ColorScheme> = {}
  for (const name of names) {
    const scheme = colorSchemes?.[name] ?? readNamedScheme(name, system)
    if (scheme !== undefined) schemes[name] = scheme
  }
  return {
    names,
    defaultTheme,
    attribute,
    storageKey: props.storageKey ?? DEFAULT_THEME_STORAGE_KEY,
    system,
    colorSchemes: schemes,
    mode,
    hasColorSchemes: colorSchemes !== undefined,
  }
}

/** The name that a set shows when the page has no attribute: `defaultTheme`, or for `'system'` the name of the light choice. */
export function readDefaultName(settings: ThemeSetSettings): string {
  return settings.defaultTheme === SYSTEM_THEME ? settings.system.light : settings.defaultTheme
}

/** The selector of a name's rule on the root: the document root, or a shadow host, with the attribute. */
function createNameSelector(attribute: string, name: string): string {
  return `:root[${attribute}="${name}"],:host([${attribute}="${name}"])`
}

/** The declarations of each name of a set, as `declare` of a theme gives them. */
export type DeclaredByName = Readonly<Record<string, Readonly<Record<string, string>>>>

/** The block of `name`: its declarations, and the color scheme of the name; none when the set has no theme of that name. */
function createBlock(
  settings: ThemeSetSettings,
  declared: DeclaredByName,
  name: string,
  selector: string,
  wraps: readonly string[],
  isScheme = true
): ThemeBlock[] {
  const declarations = declared[name]
  if (declarations === undefined) return []
  const colorScheme = isScheme ? settings.colorSchemes[name] : undefined
  return [{ selector, wraps, declarations, colorScheme }]
}

/**
 * The rules of the outermost provider's theme set, one block each: the default theme on `:where(:root)`
 * (specificity 0, for a page with no attribute), each name on the root and on a shadow host that has the
 * attribute, and for `'system'` the dark choice under `prefers-color-scheme: dark` for a page with no
 * attribute. Every block declares the whole merged theme of its name.
 */
export function createRootSetBlocks(
  settings: ThemeSetSettings,
  declared: DeclaredByName
): ThemeBlock[] {
  const { names, attribute, system, defaultTheme } = settings
  const blocks = createBlock(settings, declared, readDefaultName(settings), ROOT_SELECTOR, [])
  for (const name of names) {
    blocks.push(...createBlock(settings, declared, name, createNameSelector(attribute, name), []))
  }
  if (defaultTheme === SYSTEM_THEME) {
    blocks.push(
      ...createBlock(settings, declared, system.dark, `:where(:root:not([${attribute}]))`, [
        '@media (prefers-color-scheme: dark)',
      ])
    )
  }
  return blocks
}

/** How a nested provider of a set meets the page: it follows the attribute, or it stays on one name. */
export type NestedKind = 'following' | 'fixed'

/**
 * The rules of the class `className` of a nested provider's theme set.
 *
 * - Following (no `mode`): the wrapper has no attribute. `.<class>:not([attr])` holds the values of the default
 *   theme; for each other name, the same selector inside `@scope ([attr="<name>"]) to ([attr])` holds that
 *   name's, so the nearest element with the attribute above decides; for `'system'`, the dark choice sits in
 *   `@media (prefers-color-scheme: dark)` inside a scope of the root with no attribute. A name the provider
 *   has no theme for gets the values of its default. A color scheme is declared only when `colorSchemes` was
 *   given, since the page declares its own.
 * - Fixed (`mode`): `.<class>[attr="<mode>"]` holds the values of the mode: the wrapper has that attribute.
 *   The color scheme of the mode is always declared.
 */
export function createNestedSetBlocks(
  className: string,
  settings: ThemeSetSettings,
  declared: DeclaredByName,
  kind: NestedKind
): ThemeBlock[] {
  const { attribute, defaultTheme, system, names, mode } = settings
  if (kind === 'fixed') {
    const selector = `.${className}[${attribute}="${mode}"]`
    return createBlock(settings, declared, mode as string, selector, [])
  }
  const own = `.${className}:not([${attribute}])`
  const isScheme = settings.hasColorSchemes
  const first = readDefaultName(settings)
  const blocks = createBlock(settings, declared, first, own, [], isScheme)
  for (const name of names.filter((other) => other !== first)) {
    const wraps = [`@scope ([${attribute}="${name}"]) to ([${attribute}])`]
    blocks.push(...createBlock(settings, declared, name, own, wraps, isScheme))
  }
  if (defaultTheme === SYSTEM_THEME) {
    const wraps = [
      '@media (prefers-color-scheme: dark)',
      `@scope (:root:not([${attribute}])) to ([${attribute}])`,
    ]
    blocks.push(...createBlock(settings, declared, system.dark, own, wraps, isScheme))
  }
  return blocks
}

/** The text of `blocks` that names a set: the same blocks, the same id. */
export function hashThemeBlocks(blocks: readonly ThemeBlock[]): string {
  return hashString(
    blocks
      .map(
        ({ selector, wraps = [], declarations, colorScheme }) =>
          `${wraps.join('|')}|${selector}{${Object.entries(declarations)
            .map(([name, value]) => `${name}:${value};`)
            .join('')}${colorScheme ?? ''}}`
      )
      .join('')
  )
}

/** `rule` inside the at-rule preludes `wraps`, the outermost first. */
export function wrapRule(wraps: readonly string[], rule: string): string {
  return wraps.reduceRight((inner, wrap) => `${wrap}{${inner}}`, rule)
}

/**
 * The text of the rules of `blocks`, every variable of each (no pruning): all in one rule in the theme
 * layer of `prefix` when there are layers, else one rule for each block. A block that declares nothing
 * has no rule. What a page that cannot ask the cache (a provider of the server components build) writes.
 */
export function createThemeSetRules(
  prefix: string,
  hasLayers: boolean,
  blocks: readonly ThemeBlock[]
): string[] {
  const rules = blocks.flatMap(({ selector, wraps = [], declarations, colorScheme }) => {
    const body =
      Object.entries(declarations)
        .map(([name, value]) => `${name}:${value};`)
        .join('') + (colorScheme ? `color-scheme:${colorScheme};` : '')
    return body === '' ? [] : wrapRule(wraps, `${selector}{${body}}`)
  })
  if (rules.length === 0 || !hasLayers) return rules
  return [`@layer ${prefix}-theme{${rules.join('')}}`]
}
