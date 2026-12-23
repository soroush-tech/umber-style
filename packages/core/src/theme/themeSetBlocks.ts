import type { ThemeBlock } from '../cacheTypes'
import { hashString } from '../text'
import { ROOT_SELECTOR } from './theme'
import { SYSTEM_THEME, type SystemNames } from './themeScript'
import { readDefaultName, type ThemeSetSettings } from './themeSet'

/** The selector of a name's rule on the root: the document root, or a shadow host, with the attribute. */
function createNameSelector(attribute: string, name: string): string {
  return `:root[${attribute}="${name}"],:host([${attribute}="${name}"])`
}

/**
 * The blocks of an element marked `system` (chosen under a named default): the dark choice of `system` under the
 * dark preference and the light one under any other, each inside `wraps` too. None for a set that cannot be
 * marked. The browser picks between them, so no script has to know the device.
 */
function createFollowBlocks(
  settings: ThemeSetSettings,
  declared: DeclaredByName,
  selector: string,
  wraps: readonly string[] = [],
  isScheme = true
): ThemeBlock[] {
  const { system, defaultTheme } = settings
  if (!system || defaultTheme === SYSTEM_THEME) return []
  const { light, dark } = system
  return (
    [
      [dark, '@media (prefers-color-scheme: dark)'],
      [light, '@media not (prefers-color-scheme: dark)'],
    ] as const
  ).flatMap(([name, media]) =>
    createBlock(settings, declared, name, selector, [media, ...wraps], isScheme)
  )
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
 * (specificity 0, for a page with no attribute) and, in the same block, on its own name; each other name on the
 * root and on a shadow host that has the attribute; for `'system'` the dark choice under
 * `prefers-color-scheme: dark` for a page with no attribute; and under a named default the two blocks of a page
 * marked `system`. Every block declares the whole merged theme of its name.
 */
export function createRootSetBlocks(
  settings: ThemeSetSettings,
  declared: DeclaredByName
): ThemeBlock[] {
  const { names, attribute, system, defaultTheme } = settings
  const first = readDefaultName(settings)
  const blocks = createBlock(
    settings,
    declared,
    first,
    `${ROOT_SELECTOR},${createNameSelector(attribute, first)}`,
    []
  )
  for (const name of names.filter((other) => other !== first)) {
    blocks.push(...createBlock(settings, declared, name, createNameSelector(attribute, name), []))
  }
  if (defaultTheme === SYSTEM_THEME) {
    blocks.push(
      ...createBlock(
        settings,
        declared,
        (system as SystemNames).dark,
        `:where(:root:not([${attribute}]))`,
        ['@media (prefers-color-scheme: dark)']
      )
    )
  }
  const marked = createNameSelector(attribute, SYSTEM_THEME)
  return [...blocks, ...createFollowBlocks(settings, declared, marked)]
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
 *   `@media (prefers-color-scheme: dark)` inside a scope of the root with no attribute (or of an element marked
 *   `system`); under a named default, the dark and light choices sit in scopes of an element marked `system`, each
 *   under its media query. A name the provider has no theme for gets the values of its default. A color scheme
 *   is declared only when `colorSchemes` was given, since the page declares its own.
 * - Switch (`switchKey`): the wrapper has the attribute, so `.<class>[attr="<name>"]` holds the values of each
 *   name, whatever the page shows: the whole merged theme of the name, pruned to the variables that are not
 *   the same in every name and in every state of the provider above (`inherited`, as declared). The color
 *   scheme of each name is always declared. For `'system'` the wrapper has no attribute until one is chosen:
 *   `.<class>:not([attr])` shares the block of the light choice, and the dark choice sits in
 *   `@media (prefers-color-scheme: dark)`. Under a named default the wrapper marked `system` takes the two
 *   choices by media query.
 */
export function createNestedSetBlocks(
  className: string,
  settings: ThemeSetSettings,
  declared: DeclaredByName,
  kind: NestedKind,
  inherited: readonly Readonly<Record<string, string>>[] = []
): ThemeBlock[] {
  const { attribute, defaultTheme, system, names } = settings
  const marker = `[${attribute}="${SYSTEM_THEME}"]`
  if (kind === 'switch') {
    const varying = pickVarying(declared, names, inherited)
    const none = `.${className}:not([${attribute}])`
    const isSystem = defaultTheme === SYSTEM_THEME
    const light = readDefaultName(settings)
    // With no attribute a system default shows its light choice: one block with the name's own.
    const blocks = names.flatMap((name) => {
      const own = `.${className}[${attribute}="${name}"]`
      const selector = isSystem && name === light ? `${own},${none}` : own
      return createBlock(settings, varying, name, selector, [])
    })
    if (isSystem) {
      blocks.push(
        ...createBlock(settings, varying, (system as SystemNames).dark, none, [
          '@media (prefers-color-scheme: dark)',
        ])
      )
    }
    return [...blocks, ...createFollowBlocks(settings, varying, `.${className}${marker}`)]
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
      `@scope (:root:not([${attribute}]),${marker}) to ([${attribute}])`,
    ]
    blocks.push(
      ...createBlock(settings, declared, (system as SystemNames).dark, own, wraps, isScheme)
    )
  }
  const marked = [`@scope (${marker}) to ([${attribute}])`]
  return [...blocks, ...createFollowBlocks(settings, declared, own, marked, isScheme)]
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
