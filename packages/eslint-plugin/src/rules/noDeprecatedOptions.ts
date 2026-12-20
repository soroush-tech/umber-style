import { propertyName } from '../ast'
import { createRule } from '../createRule'
import { findImport } from '../findImport'
import { resolveObject } from '../themeObjects'

/** The options that are removed in 1.0, and the message of each. */
const DEPRECATED = { lengthKeys: 'deprecatedLengthKeys', timeKeys: 'deprecatedTimeKeys' } as const

/** The position of the options among the arguments of the functions that take them. */
const OPTIONS_AT = { createStyle: 1, configure: 0 } as const

/**
 * `no-deprecated-options`: `lengthKeys` or `timeKeys` in the options of `createStyle` or `configure`.
 * Both go in 1.0: lengths and durations are written with `px()`, `rem()` and `ms()`.
 */
export const noDeprecatedOptions = createRule({
  name: 'no-deprecated-options',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not give lengthKeys or timeKeys to createStyle or configure: both are removed in 1.0',
    },
    schema: [],
    messages: {
      deprecatedLengthKeys:
        'lengthKeys is deprecated and goes in 1.0; write lengths with px() and rem() and remove the option.',
      deprecatedTimeKeys:
        'timeKeys is deprecated and goes in 1.0; write durations with ms() and remove the option.',
    },
  },
  create(context) {
    const seen = new WeakSet<object>()
    return {
      CallExpression(node) {
        const api = findImport(context, node.callee)
        if (!api || !Object.hasOwn(OPTIONS_AT, api.imported)) return
        const index = OPTIONS_AT[api.imported as keyof typeof OPTIONS_AT]
        const options = resolveObject(context, node.arguments[index])
        if (!options) return
        for (const property of options.properties) {
          if (property.type !== 'Property' || seen.has(property)) continue
          const name = propertyName(property)
          if (name === null || !Object.hasOwn(DEPRECATED, name)) continue
          seen.add(property)
          context.report({ node: property, messageId: DEPRECATED[name as keyof typeof DEPRECATED] })
        }
      },
    }
  },
})
