import { createTokens } from '@umber-style/core'
import {
  createNestedSetBlocks,
  createRootSetBlocks,
  createThemeSetRules,
  readThemeModes,
} from '@umber-style/core/internal'
import type { StyleText } from '../server'
import type { ScopeSet, ScopeTheme, SentTokens } from './ProviderScope'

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
  set: ScopeSet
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

/** The style elements of a nested provider's theme set: its class (none when it declares nothing), then its other classes. `whole` is the whole theme of the mode of a provider that stays on one. */
export function createNestedSetStyles(
  prefix: string,
  theme: ScopeTheme,
  set: ScopeSet,
  whole: object
): readonly StyleText[] {
  const { classId, layerOrder, properties, styles, tokens } = theme
  const { settings } = set
  const kind = settings.mode === undefined ? 'following' : 'fixed'
  const declared: Record<string, Record<string, string>> = {}
  if (kind === 'fixed') declared[settings.mode as string] = declareRecord(prefix, whole, tokens)
  else
    for (const name of settings.names)
      declared[name] = declareRecord(prefix, set.plains[name], tokens)
  const rules = createThemeSetRules(
    prefix,
    layerOrder !== '',
    createNestedSetBlocks(classId, settings, declared, kind)
  )
  if (rules.length === 0) return styles
  return [{ href: classId, text: layerOrder + properties + rules.join('') }, ...styles]
}
