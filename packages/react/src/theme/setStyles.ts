import { createTokens } from '@umber-style/core'
import {
  createNestedSetBlocks,
  createThemeRule,
  ROOT_SELECTOR,
  toDeclarationText,
  createRootSetBlocks,
  createThemeSetRules,
  readThemeModes,
} from '@umber-style/core/internal'
import type { StyleText } from '../server'
import type { ScopeTheme, SentTokens } from './ProviderScope'
import type { ResolvedSet } from './resolveScopeSet'

/** The declarations of the variables of `values`, by name: what the engine's `declare` gives. */
export function declareRecord(
  prefix: string,
  values: object,
  tokens: SentTokens
): Record<string, string> {
  const { themeModes, ...options } = tokens
  // A theme reads the `$modes` of the base theme with its own: the same ones the server read.
  const read =
    themeModes === undefined
      ? values
      : { ...values, $modes: { ...themeModes, ...readThemeModes(values) } }
  return createTokens(read, { ...options, prefix }).declare(read)
}

/** The style element of the root rule of a theme set, and that rule alone: every name declares the base theme (when it was sent), then what it was given. */
export function createRootSetStyle(
  prefix: string,
  theme: ScopeTheme,
  set: ResolvedSet
): { style: StyleText; rule: string | undefined } {
  const { base, layerOrder, rootId, tokens, properties } = theme
  const under = base === undefined ? {} : declareRecord(prefix, base.theme, tokens)
  const declared: Record<string, Record<string, string>> = {}
  for (const name of set.settings.names) {
    declared[name] = { ...under, ...declareRecord(prefix, set.plains[name], tokens) }
  }
  const rules = createThemeSetRules(
    prefix,
    layerOrder !== '',
    createRootSetBlocks(set.settings, declared)
  )
  const text = layerOrder + (base?.properties ?? '') + properties + rules.join('')
  // One rule when there are layers: the one that `keepRootRule` leaves alone.
  return { style: { href: rootId, text }, rule: layerOrder !== '' ? rules[0] : undefined }
}

/**
 * The style elements of a nested provider's theme set: its class (none when it declares nothing), then its
 * other classes. `whole` is the whole theme of each name, which a provider with a switch declares, and
 * `inherited` the whole themes that the provider above can show (see `createNestedSetBlocks`).
 */
export function createNestedSetStyles(
  prefix: string,
  theme: ScopeTheme,
  set: ResolvedSet,
  whole: Readonly<Record<string, object>>,
  inherited: readonly object[]
): readonly StyleText[] {
  const { classId, layerOrder, properties, styles, tokens } = theme
  const { settings } = set
  const kind = settings.switchKey === undefined ? 'following' : 'switch'
  const declared: Record<string, Record<string, string>> = {}
  for (const name of settings.names) {
    declared[name] = declareRecord(
      prefix,
      kind === 'switch' ? whole[name] : set.plains[name],
      tokens
    )
  }
  const above =
    kind === 'switch' ? inherited.map((each) => declareRecord(prefix, each, tokens)) : []
  const rules = createThemeSetRules(
    prefix,
    layerOrder !== '',
    createNestedSetBlocks(classId, settings, declared, kind, above)
  )
  if (rules.length === 0) return styles
  return [{ href: classId, text: layerOrder + properties + rules.join('') }, ...styles]
}

/** The declarations of the variables of `values`, `--name:value;` for each: the text that the engine's `readThemeText` gives. */
export function declareValues(prefix: string, values: object, tokens: SentTokens): string {
  return toDeclarationText(Object.entries(declareRecord(prefix, values, tokens)))
}

/** The declarations of the given theme, and its color-scheme. */
function declareOwn(prefix: string, given: object, theme: ScopeTheme): string {
  const { colorScheme, tokens } = theme
  return declareValues(prefix, given, tokens) + (colorScheme ? `color-scheme:${colorScheme};` : '')
}

/** The style element of the root rule (the base theme, then the given one, on `:root`) and that rule alone; none when it declares nothing. */
export function createRootStyle(
  prefix: string,
  given: object,
  theme: ScopeTheme
): { style: StyleText; rule: string } | undefined {
  const { base, layerOrder, rootId, tokens, properties } = theme
  const body =
    (base === undefined ? '' : declareValues(prefix, base.theme, tokens)) +
    declareOwn(prefix, given, theme)
  if (body === '') return undefined
  const rule = createThemeRule(prefix, layerOrder !== '', ROOT_SELECTOR, body)
  const text = layerOrder + (base?.properties ?? '') + properties + rule
  return { style: { href: rootId, text }, rule }
}

/** The style elements of a nested provider: of its theme class (none when it declares nothing), then of its other classes. */
export function createNestedStyles(
  prefix: string,
  given: object,
  theme: ScopeTheme
): readonly StyleText[] {
  const { classId, layerOrder, properties, styles } = theme
  const own = declareOwn(prefix, given, theme)
  if (own === '') return styles
  const rule = createThemeRule(prefix, layerOrder !== '', `.${classId}`, own)
  return [{ href: classId, text: layerOrder + properties + rule }, ...styles]
}

/** What `createScopeStyles` reads of a provider besides the theme it was sent. */
export interface ScopeStylesParts {
  readonly isNested: boolean
  readonly own: ScopeTheme | undefined
  readonly mergedByName: Record<string, object> | undefined
  readonly inherited: readonly object[]
}

/** The style texts of a provider and, for a root provider, its root rule, from what it was sent. */
export function createScopeStyles(
  prefix: string,
  given: object,
  theme: ScopeTheme | undefined,
  set: ResolvedSet | undefined,
  { isNested, own, mergedByName, inherited }: ScopeStylesParts
): { list: readonly StyleText[]; rule: string | undefined } {
  if (theme === undefined) return { list: [], rule: undefined }
  if (set === undefined) {
    if (isNested) return { list: createNestedStyles(prefix, given, theme), rule: undefined }
    const root = createRootStyle(prefix, given, theme)
    return { list: root === undefined ? [] : [root.style], rule: root?.rule }
  }
  if (isNested) {
    const list = createNestedSetStyles(
      prefix,
      own as ScopeTheme,
      set,
      mergedByName as Record<string, object>,
      inherited
    )
    return { list, rule: undefined }
  }
  const root = createRootSetStyle(prefix, theme, set)
  return { list: [root.style], rule: root.rule }
}
