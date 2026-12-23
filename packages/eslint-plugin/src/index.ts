import type { ESLint, Linter, Rule } from 'eslint'
import { version } from '../package.json'
import { hybridTransform } from './rules/hybridTransform'
import { noBareThemeLength } from './rules/noBareThemeLength'
import { noDeprecatedImports } from './rules/noDeprecatedImports'
import { noDeprecatedOptions } from './rules/noDeprecatedOptions'
import { noEmInNativeSheet } from './rules/noEmInNativeSheet'
import { noInlineStyle } from './rules/noInlineStyle'
import { noLayoutAnimation } from './rules/noLayoutAnimation'
import { noLiveValueOnPlainElement } from './rules/noLiveValueOnPlainElement'
import { noStyledInRender } from './rules/noStyledInRender'
import { noTokenArithmetic } from './rules/noTokenArithmetic'
import { preferStyleValue } from './rules/preferStyleValue'
import { preferUnitHelpers } from './rules/preferUnitHelpers'

/** The rules of the plugin, by name. */
const rules: Record<string, Rule.RuleModule> = {
  'hybrid-transform': hybridTransform,
  'no-bare-theme-length': noBareThemeLength,
  'no-deprecated-imports': noDeprecatedImports,
  'no-deprecated-options': noDeprecatedOptions,
  'no-em-in-native-sheet': noEmInNativeSheet,
  'no-inline-style': noInlineStyle,
  'no-layout-animation': noLayoutAnimation,
  'no-live-value-on-plain-element': noLiveValueOnPlainElement,
  'no-styled-in-render': noStyledInRender,
  'no-token-arithmetic': noTokenArithmetic,
  'prefer-style-value': preferStyleValue,
  'prefer-unit-helpers': preferUnitHelpers,
}

/** The name the plugin has in a config, and the prefix of each of its rules. */
const PREFIX = 'umber-style'

/** The rules of `recommended`. */
const RECOMMENDED = [
  'prefer-unit-helpers',
  'no-bare-theme-length',
  'no-deprecated-options',
  'no-deprecated-imports',
  'no-styled-in-render',
  'no-live-value-on-plain-element',
  'no-layout-animation',
  'no-token-arithmetic',
  'hybrid-transform',
  'no-em-in-native-sheet',
]

/** The rules `strict` adds to `recommended`: the ones that cost more attention. */
const STRICT = ['prefer-style-value', 'no-inline-style']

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
const turnOn = (names: string[]): Linter.RulesRecord =>
  Object.fromEntries(names.map((name) => [`${PREFIX}/${name}`, 'error']))
const recommendedRules = turnOn(RECOMMENDED)

plugin.configs.recommended = {
  name: `${PREFIX}/recommended`,
  plugins: { [PREFIX]: plugin },
  rules: recommendedRules,
}
// `strict` is `recommended` and the rules that cost more attention.
plugin.configs.strict = {
  name: `${PREFIX}/strict`,
  plugins: { [PREFIX]: plugin },
  rules: { ...recommendedRules, ...turnOn(STRICT) },
}

export { createRule } from './createRule'
export type { RuleDefinition } from './createRule'
export { isUmberSource } from './isUmberSource'
export { plugin }
export default plugin
