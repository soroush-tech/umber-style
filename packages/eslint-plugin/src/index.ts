import type { ESLint, Linter, Rule } from 'eslint'
import { version } from '../package.json'
import { noBareThemeLength } from './rules/noBareThemeLength'
import { noDeprecatedOptions } from './rules/noDeprecatedOptions'
import { preferUnitHelpers } from './rules/preferUnitHelpers'

/** The rules of the plugin, by name. */
const rules: Record<string, Rule.RuleModule> = {
  'no-bare-theme-length': noBareThemeLength,
  'no-deprecated-options': noDeprecatedOptions,
  'prefer-unit-helpers': preferUnitHelpers,
}

/** The name the plugin has in a config, and the prefix of each of its rules. */
const PREFIX = 'umber-style'

/** The rules of `recommended`. */
const RECOMMENDED = ['prefer-unit-helpers', 'no-bare-theme-length', 'no-deprecated-options']

/**
 * The plugin, in the shape both tools load: ESLint as a flat-config plugin and oxlint through
 * `jsPlugins`.
 */
const plugin = {
  meta: { name: '@umber-style/eslint-plugin', version },
  rules,
  configs: {} as { recommended: Linter.Config; strict: Linter.Config },
} satisfies ESLint.Plugin

/** The rules of `recommended`, by `umber-style/<rule>`. */
const recommendedRules: Linter.RulesRecord = Object.fromEntries(
  RECOMMENDED.map((name) => [`${PREFIX}/${name}`, 'error'])
)

plugin.configs.recommended = {
  name: `${PREFIX}/recommended`,
  plugins: { [PREFIX]: plugin },
  rules: recommendedRules,
}
// `strict` is `recommended` and the rules that cost more attention.
plugin.configs.strict = {
  name: `${PREFIX}/strict`,
  plugins: { [PREFIX]: plugin },
  rules: { ...recommendedRules },
}

export { createRule } from './createRule'
export type { RuleDefinition } from './createRule'
export { isUmberSource } from './isUmberSource'
export { plugin }
export default plugin
