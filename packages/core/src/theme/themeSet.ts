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
  readonly switchKey?: string
  readonly colorScheme?: unknown
  readonly colorSchemes?: Readonly<Record<string, ColorScheme>>
  readonly system?: { readonly light: string; readonly dark: string }
  readonly attribute?: string
  readonly storageKey?: string
  readonly isRoot?: boolean
}

/**
 * A theme set as the engine and the bindings read it: what `themeScript` needs (its shape matches
 * `ThemeScriptOptions`), the color scheme of each name, and `switchKey` for a nested provider that has its own switch.
 */
export interface ThemeSetSettings {
  readonly names: readonly string[]
  readonly defaultTheme: string
  readonly attribute: string
  readonly storageKey: string
  readonly system: { readonly light: string; readonly dark: string }
  /** The color scheme of each name that has one: from `colorSchemes`, else from the name (`light`, `dark`, and the names `system` picks). */
  readonly colorSchemes: Readonly<Record<string, ColorScheme>>
  /** The key that finds the switch of a nested provider that has its own, or undefined for one that follows the page's. */
  readonly switchKey: string | undefined
  /** Whether `colorSchemes` was given: a nested provider that follows the page declares color-schemes only then. */
  readonly hasColorSchemes: boolean
}

/** How `readThemeSet` is asked. */
export interface ThemeSetContext {
  /** Whether no provider of the engine is above: `switchKey` is an error there. */
  readonly isOutermost: boolean
  /** Whether a provider must have `theme` or `themes`: where the type system does not say. */
  readonly isRequired?: boolean
  /**
   * The default of the switch above: the page's, or the nearest provider with a `switchKey`'s. A nested provider
   * that follows it and was given no `defaultTheme` takes it. Ignored for the outermost provider.
   */
  readonly inheritedDefault?: string
}

/**
 * The settings of a set before its default is known: a follower given no `defaultTheme` has `undefined`, which
 * `completeThemeSet` fills from the switch above. What a provider that cannot see the tree (the server
 * components build) reads.
 */
export type ThemeSetDraft = Omit<ThemeSetSettings, 'defaultTheme'> & {
  readonly defaultTheme: string | undefined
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
  if (props.theme !== undefined && typeof props.theme !== 'string') {
    fail('theme is a theme only without themes: with themes it is the name to show.')
  }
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

/** Checks that `defaultTheme` is a name of `names`, or `'system'` with both names of `system` among them. */
function checkDefault(
  defaultTheme: string,
  names: readonly string[],
  system: ThemeSetSettings['system']
): void {
  const isSystem = defaultTheme === SYSTEM_THEME
  if (!isSystem && !names.includes(defaultTheme)) {
    fail('defaultTheme must be one of the names of themes, or "system".')
  }
  if (isSystem && !(names.includes(system.light) && names.includes(system.dark))) {
    fail(
      'defaultTheme "system" needs both names of system ("light" and "dark" by default) in themes.'
    )
  }
}

/** Checks `defaultTheme` when it is given, and throws a `TypeError` for a missing one where `isRequired`: it cannot be inherited. */
function checkGivenDefault(
  defaultTheme: string | undefined,
  names: string[],
  system: ThemeSetSettings['system'],
  isRequired: boolean
): void {
  if (defaultTheme !== undefined) checkDefault(defaultTheme, names, system)
  else if (isRequired) {
    fail(
      'defaultTheme is required on the outermost provider and on one with a switchKey: only a nested provider that follows the switch above can take its default.'
    )
  }
}

/** The key that a provider stores its choice under when `storageKey` is not given: one for the page, one for each `switchKey`. */
function readStorageKey(switchKey: string | undefined): string {
  return switchKey === undefined
    ? DEFAULT_THEME_STORAGE_KEY
    : `${DEFAULT_THEME_STORAGE_KEY}:${switchKey}`
}

/** Throws a `TypeError` for a `switchKey` that is not a non-empty string, or that is on the outermost provider. */
function checkSwitchKey(switchKey: unknown, isOutermost: boolean): void {
  if (typeof switchKey !== 'string' || switchKey === '') {
    fail('switchKey must be a non-empty string.')
  }
  if (isOutermost) {
    fail(
      'switchKey is for a nested provider: the outermost one is the switch of the page, which useSwitchTheme() reaches with no key.'
    )
  }
}

/** The color scheme of each name that has one: the one given in `colorSchemes`, else the one the name implies. */
function readSchemes(
  names: string[],
  system: ThemeSetSettings['system'],
  colorSchemes: ThemeSetProps['colorSchemes']
): Record<string, ColorScheme> {
  const schemes: Record<string, ColorScheme> = {}
  for (const name of names) {
    const scheme = colorSchemes?.[name] ?? readNamedScheme(name, system)
    if (scheme !== undefined) schemes[name] = scheme
  }
  return schemes
}

/**
 * Reads the props of a provider like `readThemeSet`, but leaves the default open for a follower: undefined for one
 * that has no `themes`, else the draft of its set, whose `defaultTheme` is undefined when a nested provider with no
 * `switchKey` was given none. Throws the same `TypeError`s, and one for a missing `defaultTheme` where it cannot be
 * inherited: on the outermost provider and on one with a `switchKey`.
 */
export function readThemeSetDraft(
  props: ThemeSetProps,
  { isOutermost, isRequired = false }: ThemeSetContext
): ThemeSetDraft | undefined {
  const { themes, defaultTheme, switchKey, colorSchemes } = props
  if (themes === undefined) {
    if (isRequired && props.theme === undefined) fail('pass theme or themes.')
    return undefined
  }
  rejectSetClashes(props)
  const names = Object.keys(themes)
  if (names.length === 0) fail('themes must have at least one theme.')
  for (const name of names) checkName(name, 'the name')
  const system = props.system ?? { light: 'light', dark: 'dark' }
  checkGivenDefault(defaultTheme, names, system, isOutermost || switchKey !== undefined)
  if (typeof props.theme === 'string' && !names.includes(props.theme)) {
    fail(`theme "${props.theme}" must be one of the names of themes.`)
  }
  if (switchKey !== undefined) checkSwitchKey(switchKey, isOutermost)
  const attribute = props.attribute ?? DEFAULT_THEME_ATTRIBUTE
  if (!THEME_ATTRIBUTE_PATTERN.test(attribute)) {
    fail('attribute must be "data-" and lowercase letters, digits and hyphens.')
  }
  const schemes = readSchemes(names, system, colorSchemes)
  return {
    names,
    defaultTheme,
    attribute,
    storageKey: props.storageKey ?? readStorageKey(switchKey),
    system,
    colorSchemes: schemes,
    switchKey,
    hasColorSchemes: colorSchemes !== undefined,
  }
}

/**
 * The settings of `draft`: its own default as given (a follower may have one of its own: it may hold only some
 * names of the page, so the page's default need not be one of them), else `inheritedDefault`, the default of
 * the switch above, which must be a name of this set too (or `'system'` with its names). Throws a `TypeError`
 * where there is none to take.
 */
export function completeThemeSet(
  draft: ThemeSetDraft,
  inheritedDefault: string | undefined
): ThemeSetSettings {
  const { defaultTheme = inheritedDefault } = draft
  if (defaultTheme === undefined) {
    fail('defaultTheme is required here: no provider with themes is above to take the default of.')
  }
  if (draft.defaultTheme === undefined) checkDefault(defaultTheme, draft.names, draft.system)
  return { ...draft, defaultTheme }
}

/**
 * Reads the props of a provider: undefined for one that has no `themes` (it behaves as it always did),
 * else the settings of its set. Throws a `TypeError` in every build for what cannot be a set: a `theme` that
 * is a theme object (a string `theme` is the name to show) or one that is no name of `themes`, `isRoot` or
 * `colorScheme` next to `themes`, a name that is not letters, digits, underscores and hyphens (or is `system`),
 * a `defaultTheme` that is not a name of `themes` or is missing on the outermost provider or one with a
 * `switchKey` (a follower takes `inheritedDefault`, which must be a name too), `defaultTheme: 'system'` when
 * `themes` lacks a name `system` picks, a `switchKey` that is not a non-empty string or is on the outermost
 * provider, a bad `attribute`.
 */
export function readThemeSet(
  props: ThemeSetProps,
  context: ThemeSetContext
): ThemeSetSettings | undefined {
  const draft = readThemeSetDraft(props, context)
  if (draft === undefined) return undefined
  return completeThemeSet(draft, context.isOutermost ? undefined : context.inheritedDefault)
}

/** The name that a set shows when the page has no attribute: `defaultTheme`, or for `'system'` the name of the light choice. */
export function readDefaultName(settings: ThemeSetSettings): string {
  return settings.defaultTheme === SYSTEM_THEME ? settings.system.light : settings.defaultTheme
}

/** `name` when it is one of the names of the set, else undefined: what a store may hold from an earlier provider. */
export function readKnownName(
  settings: ThemeSetSettings,
  name: string | undefined
): string | undefined {
  return name !== undefined && settings.names.includes(name) ? name : undefined
}

/** The name that a provider shows while `name` is chosen: `name` when it is one of the names, else the default. */
export function readShownName(settings: ThemeSetSettings, name: string | undefined): string {
  return readKnownName(settings, name) ?? readDefaultName(settings)
}

/**
 * The value of the attribute that the element of a nested provider with a switch renders while `name` is
 * chosen: `name` when it is one of the names, else the default; none for `'system'`, which the media query decides.
 */
export function readSwitchAttribute(
  settings: ThemeSetSettings,
  name: string | undefined
): string | undefined {
  return (
    readKnownName(settings, name) ??
    (settings.defaultTheme === SYSTEM_THEME ? undefined : settings.defaultTheme)
  )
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

/** How a nested provider of a set meets the page: it follows the attribute above, or it has a switch of its own. */
export type NestedKind = 'following' | 'switch'

/**
 * The declarations of `declared` that a switch has to write: a variable that is not the same in every name,
 * and in every state of the provider above (`inherited`). A variable that is the same everywhere is left to
 * the provider above, which gives that value whatever state it is in.
 */
function pickVarying(
  declared: DeclaredByName,
  names: readonly string[],
  inherited: readonly Readonly<Record<string, string>>[]
): DeclaredByName {
  const all = [...names.map((name) => declared[name] ?? {}), ...inherited]
  const keys = new Set(all.flatMap((declarations) => Object.keys(declarations)))
  const varying = [...keys].filter((key) =>
    all.some((declarations) => declarations[key] !== all[0][key])
  )
  return Object.fromEntries(
    names.map((name) => [
      name,
      Object.fromEntries(
        varying.flatMap((key) =>
          key in (declared[name] ?? {}) ? [[key, declared[name][key]]] : []
        )
      ),
    ])
  )
}

/**
 * The rules of the class `className` of a nested provider's theme set.
 *
 * - Following (no `switchKey`): the wrapper has no attribute. `.<class>:not([attr])` holds the values of the default
 *   theme; for each other name, the same selector inside `@scope ([attr="<name>"]) to ([attr])` holds that
 *   name's, so the nearest element with the attribute above decides; for `'system'`, the dark choice sits in
 *   `@media (prefers-color-scheme: dark)` inside a scope of the root with no attribute. A name the provider
 *   has no theme for gets the values of its default. A color scheme is declared only when `colorSchemes` was
 *   given, since the page declares its own.
 * - Switch (`switchKey`): the wrapper has the attribute, so `.<class>[attr="<name>"]` holds the values of each
 *   name, whatever the page shows: the whole merged theme of the name, pruned to the variables that are not
 *   the same in every name and in every state of the provider above (`inherited`, as declared). The color
 *   scheme of each name is always declared. For `'system'` the wrapper has no attribute until one is chosen:
 *   `.<class>:not([attr])` holds the light choice, and the dark choice sits in `@media (prefers-color-scheme: dark)`.
 */
export function createNestedSetBlocks(
  className: string,
  settings: ThemeSetSettings,
  declared: DeclaredByName,
  kind: NestedKind,
  inherited: readonly Readonly<Record<string, string>>[] = []
): ThemeBlock[] {
  const { attribute, defaultTheme, system, names } = settings
  if (kind === 'switch') {
    const varying = pickVarying(declared, names, inherited)
    const blocks = names.flatMap((name) =>
      createBlock(settings, varying, name, `.${className}[${attribute}="${name}"]`, [])
    )
    if (defaultTheme === SYSTEM_THEME) {
      const none = `.${className}:not([${attribute}])`
      blocks.push(
        ...createBlock(settings, varying, readDefaultName(settings), none, []),
        ...createBlock(settings, varying, system.dark, none, [
          '@media (prefers-color-scheme: dark)',
        ])
      )
    }
    return blocks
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
