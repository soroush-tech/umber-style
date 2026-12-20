import type { ESLint, Linter, Rule } from 'eslint'
import { version } from '../package.json'

/** The rules of the plugin, by name. */
const rules: Record<string, Rule.RuleModule> = {}

/** The name the plugin has in a config, and the prefix of each of its rules. */
const PREFIX = 'umber-style'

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
const recommendedRules: Linter.RulesRecord = {}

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
