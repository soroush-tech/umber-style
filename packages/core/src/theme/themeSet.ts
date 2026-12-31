import type { ColorScheme } from '../types'
import {
  DEFAULT_THEME_ATTRIBUTE,
  DEFAULT_THEME_STORAGE_KEY,
  hasSystemNames,
  readSystemNames,
  SYSTEM_THEME,
  type SystemNames,
  type SystemOption,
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
  readonly system?: SystemOption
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
  /** The names the device's preferences pick; undefined where the device is not followed. */
  readonly system: SystemNames | undefined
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
  /**
   * The names of `system` of the switch above, when it follows the device: a follower given no `system` takes
   * them when its themes have both. Ignored for the outermost provider and one with a `switchKey`.
   */
  readonly inheritedSystem?: SystemNames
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
function readNamedScheme(name: string, system: SystemNames | undefined): ColorScheme | undefined {
  if (name === 'light' || name === system?.light) return 'light'
  if (name === 'dark' || name === system?.dark) return 'dark'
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

/**
 * Checks that `defaultTheme`, when given, is a name of `names` or `'system'`, and that both names that a
 * followed device picks (`system`) are among them.
 */
function checkDefault(
  defaultTheme: string | undefined,
  names: readonly string[],
  system: SystemNames | undefined
): void {
  const isSystem = defaultTheme === SYSTEM_THEME
  if (defaultTheme !== undefined && !isSystem && !names.includes(defaultTheme)) {
    fail('defaultTheme must be one of the names of themes, or "system".')
  }
  if (system && !hasSystemNames(names, system)) {
    const what = isSystem ? 'defaultTheme "system"' : 'system'
    fail(`${what} needs both names of system ("light" and "dark" by default) in themes.`)
  }
}

/**
 * The default of the outermost provider that was given none: `'system'` when it follows the device (`system`
 * was given), else the first name.
 */
export function readImplicitDefault(
  names: readonly string[],
  system: SystemNames | undefined
): string {
  return system ? SYSTEM_THEME : names[0]
}

/**
 * The default that a draft holds: `defaultTheme` when it is given (and checked), else the implicit one on
 * the outermost provider, else undefined, which a follower takes from above. A provider with a `switchKey`
 * must be given one: a `TypeError`.
 */
function readDraftDefault(
  { defaultTheme, switchKey }: ThemeSetProps,
  names: string[],
  system: SystemNames | undefined,
  isOutermost: boolean
): string | undefined {
  checkDefault(defaultTheme, names, system)
  if (defaultTheme !== undefined) return defaultTheme
  if (switchKey !== undefined) {
    fail(
      'defaultTheme is required on a provider with a switchKey: only a nested provider that follows the switch above can take its default.'
    )
  }
  return isOutermost ? readImplicitDefault(names, system) : undefined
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
  system: SystemNames | undefined,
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
 * `switchKey` was given none. The outermost provider given none has the implicit one. Throws the same
 * `TypeError`s, and one for a missing `defaultTheme` on a provider with a `switchKey`.
 */
export function readThemeSetDraft(
  props: ThemeSetProps,
  { isOutermost, isRequired = false }: ThemeSetContext
): ThemeSetDraft | undefined {
  const { themes, switchKey, colorSchemes } = props
  if (themes === undefined) {
    if (isRequired && props.theme === undefined) fail('pass theme or themes.')
    return undefined
  }
  rejectSetClashes(props)
  const names = Object.keys(themes)
  if (names.length === 0) fail('themes must have at least one theme.')
  for (const name of names) checkName(name, 'the name')
  const system = readSystemNames(props.system, props.defaultTheme)
  const defaultTheme = readDraftDefault(props, names, system, isOutermost)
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
 * where there is none to take. A follower given no `system` takes `inheritedSystem`, the names of the switch
 * above, when its own themes have both.
 */
export function completeThemeSet(
  draft: ThemeSetDraft,
  inheritedDefault: string | undefined,
  inheritedSystem?: SystemNames
): ThemeSetSettings {
  const { defaultTheme = inheritedDefault, names, switchKey } = draft
  if (defaultTheme === undefined) {
    fail('defaultTheme is required here: no provider with themes is above to take the default of.')
  }
  const isTaken =
    switchKey === undefined && inheritedSystem && hasSystemNames(names, inheritedSystem)
  const system =
    draft.system ?? (isTaken ? inheritedSystem : readSystemNames(undefined, defaultTheme))
  if (draft.defaultTheme === undefined) checkDefault(defaultTheme, names, system)
  return { ...draft, defaultTheme, system }
}

/**
 * Reads the props of a provider: undefined for one that has no `themes` (it behaves as it always did),
 * else the settings of its set. Throws a `TypeError` in every build for what cannot be a set: a `theme` that
 * is a theme object (a string `theme` is the name to show) or one that is no name of `themes`, `isRoot` or
 * `colorScheme` next to `themes`, a name that is not letters, digits, underscores and hyphens (or is `system`),
 * a `defaultTheme` that is not a name of `themes` or is missing on a provider with a `switchKey` (the
 * outermost provider given none has `readImplicitDefault`; a follower takes `inheritedDefault`, which must be a
 * name too), `defaultTheme: 'system'` when
 * `themes` lacks a name `system` picks, a `switchKey` that is not a non-empty string or is on the outermost
 * provider, a bad `attribute`.
 */
export function readThemeSet(
  props: ThemeSetProps,
  context: ThemeSetContext
): ThemeSetSettings | undefined {
  const draft = readThemeSetDraft(props, context)
  if (draft === undefined) return undefined
  if (context.isOutermost) return completeThemeSet(draft, undefined)
  return completeThemeSet(draft, context.inheritedDefault, context.inheritedSystem)
}

/** The name that a set shows when the page has no attribute: `defaultTheme`, or for `'system'` the name of the light choice. */
export function readDefaultName({ defaultTheme, system }: ThemeSetSettings): string {
  // A `'system'` default always has its names.
  return defaultTheme === SYSTEM_THEME ? (system as SystemNames).light : defaultTheme
}

/** `name` when it is one of the names of the set, else undefined: what a store may hold from an earlier provider. */
export function readKnownName(
  settings: Pick<ThemeSetSettings, 'names'>,
  name: string | undefined
): string | undefined {
  return name !== undefined && settings.names.includes(name) ? name : undefined
}

/**
 * The name that a provider shows while `name` is chosen: `name` when it is one of the names, else the default.
 * While the switch follows the device (`name` is `'system'`), the choice of `system` for its scheme.
 */
export function readShownName(
  settings: ThemeSetSettings,
  name: string | undefined,
  isDeviceDark = false
): string {
  const { system } = settings
  if (name === SYSTEM_THEME && system) return isDeviceDark ? system.dark : system.light
  return readKnownName(settings, name) ?? readDefaultName(settings)
}

/**
 * The value of the attribute that the element of a switch holds while `name` is chosen: `name` when it is one
 * of the names, else the default. None under a `'system'` default with no name chosen, which the media query
 * decides; `system` itself when that was chosen under a named default, whose CSS would else show.
 */
export function readSwitchAttribute(
  settings: Pick<ThemeSetSettings, 'names' | 'defaultTheme' | 'system'>,
  name: string | undefined
): string | undefined {
  const known = readKnownName(settings, name)
  if (known !== undefined) return known
  if (settings.defaultTheme === SYSTEM_THEME) return undefined
  return name === SYSTEM_THEME && settings.system ? name : settings.defaultTheme
}
