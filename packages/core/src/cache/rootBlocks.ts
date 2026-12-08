import { scanVariables } from '../text'
import { toDeclarationText, wrapRule } from '../theme'
import { type RootBlock, type RootTheme, VARIABLE_START } from './cacheState'

/** Every variable that some block of `theme` declares, once, in the order the blocks declare them. */
export function listRootNames(theme: RootTheme): string[] {
  return [...new Set(theme.blocks.flatMap((block) => Object.keys(block.declarations)))]
}

/** The variables that the values of `name` in the blocks of `theme` refer to. */
export function readRootReferences(theme: RootTheme, name: string): string[] {
  return theme.blocks.flatMap((block) => {
    const value = block.declarations[name]
    return value === undefined ? [] : scanVariables(value, VARIABLE_START)
  })
}

/** The rule of one block with the variables `names` (those it declares), and its color-scheme: `selector{...}` inside its at-rules; none when that is nothing. */
function createBlockRule(block: RootBlock, names: readonly string[]): string | undefined {
  const declared = names
    .filter((name) => block.declarations[name] !== undefined)
    .map((name): [string, string] => [name, block.declarations[name]])
  const body = toDeclarationText(declared) + block.schemeText
  if (body === '') return undefined
  return wrapRule(block.wraps, `${block.selector}{${body}}`)
}

/**
 * The rules of `theme` with the variables `names`: all blocks in one rule inside the theme layer when
 * there are layers, else one rule for each block. A block with nothing to write has no rule.
 */
export function createRootRuleList(
  prefix: string,
  hasLayers: boolean,
  theme: RootTheme,
  names: Iterable<string>
): readonly string[] {
  const list = [...names]
  const rules = theme.blocks.flatMap((block) => createBlockRule(block, list) ?? [])
  if (rules.length === 0) return []
  return hasLayers ? [`@layer ${prefix}-theme{${rules.join('')}}`] : rules
}
