import { assemblePlugin, rules } from './createPlugin'

/**
 * The plugin, in the shape both tools load: ESLint as a flat-config plugin and oxlint through
 * `jsPlugins`.
 */
const plugin = assemblePlugin('@umber-style/eslint-plugin', 'umber-style', rules)

export { createPlugin } from './createPlugin'
export type { PluginOptions, UmberPlugin } from './createPlugin'
export { createRule } from './createRule'
export type { RuleDefinition } from './createRule'
export { isUmberSource } from './isUmberSource'
export { plugin }
export default plugin
