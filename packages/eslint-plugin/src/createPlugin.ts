import type { ESLint, Linter, Rule } from 'eslint'
import { version } from '../package.json'
import { listedSources } from './isUmberSource'
import { configureInOwnFile } from './rules/configureInOwnFile'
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
export const rules: Record<string, Rule.RuleModule> = {
  'configure-in-own-file': configureInOwnFile,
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
  'configure-in-own-file',
]

/** The rules `strict` adds to `recommended`: the ones that cost more attention. */
const STRICT = ['prefer-style-value', 'no-inline-style']

/** A plugin of these rules, with its two configs. */
export interface UmberPlugin extends ESLint.Plugin {
  meta: { name: string; version: string }
  rules: Record<string, Rule.RuleModule>
  configs: { recommended: Linter.Config; strict: Linter.Config }
}

/** What `createPlugin` takes. */
export interface PluginOptions {
  /** The name of the plugin in a config, and the prefix of its rules: `gild` for `gild/no-inline-style`. */
  name: string
  /**
   * The modules the rules treat as UmberStyle besides its own packages, written as the `sources`
   * setting is: a module specifier or a glob of one (`@gild-ui/**`).
   */
  sources: readonly string[]
}

/** The plugin called `metaName` in its `meta`, with its configs registering it as `prefix`. */
export function assemblePlugin(
  metaName: string,
  prefix: string,
  pluginRules: Record<string, Rule.RuleModule>
): UmberPlugin {
  const plugin: UmberPlugin = {
    meta: { name: metaName, version },
    rules: pluginRules,
    configs: {} as UmberPlugin['configs'],
  }
  const turnOn = (names: string[]): Linter.RulesRecord =>
    Object.fromEntries(names.map((name) => [`${prefix}/${name}`, 'error']))
  const recommendedRules = turnOn(RECOMMENDED)

  plugin.configs.recommended = {
    name: `${prefix}/recommended`,
    plugins: { [prefix]: plugin },
    rules: recommendedRules,
  }
  // `strict` is `recommended` and the rules that cost more attention.
  plugin.configs.strict = {
    name: `${prefix}/strict`,
    plugins: { [prefix]: plugin },
    rules: { ...recommendedRules, ...turnOn(STRICT) },
  }
  return plugin
}

/** `context` as a rule of a created plugin reads it: `sources` are listed before those of the settings. */
function withSources(context: Rule.RuleContext, sources: readonly string[]): Rule.RuleContext {
  const settings = {
    ...context.settings,
    'umber-style': {
      ...(context.settings['umber-style'] as object | undefined),
      sources: [...sources, ...listedSources(context)],
    },
  }
  // A proxy of an empty object, not a copy and not an object that inherits from `context`: the two
  // tools make their contexts differently (frozen, getters on a prototype), and each member has to be
  // read with `context` as `this`.
  return new Proxy({} as Rule.RuleContext, {
    get(_target, key) {
      if (key === 'settings') return settings
      const member: unknown = Reflect.get(context, key, context)
      return typeof member === 'function' ? member.bind(context) : member
    },
  })
}

/**
 * The rules and configs of this plugin under another name, with `sources` built in: what a library
 * that re-exports UmberStyle publishes as its own plugin, so that its users list nothing. The rules
 * still match UmberStyle's own packages.
 */
export function createPlugin({ name, sources }: PluginOptions): UmberPlugin {
  const listed = [...sources]
  const wrapped = Object.entries(rules).map(([rule, { meta, create }]) => [
    rule,
    { meta, create: (context: Rule.RuleContext) => create(withSources(context, listed)) },
  ])
  return assemblePlugin(name, name, Object.fromEntries(wrapped))
}
