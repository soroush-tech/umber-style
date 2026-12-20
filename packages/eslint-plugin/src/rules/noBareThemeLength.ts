import { createRule } from '../createRule'
import { findThemes } from '../themeObjects'
import { walkTheme } from '../themeValues'
import { createCallFix } from '../unitHelpers'
import type { UnitHelper } from '../unitHelpers'

/** The top-level keys of a theme whose numbers are lengths: the default `lengthKeys` of the engine. */
const LENGTH_KEYS = new Set(['space', 'sizes', 'radii', 'fontSizes', 'borderWidths'])

/**
 * `no-bare-theme-length`: a number with no unit under a length key of a theme (`space`, `sizes`,
 * `radii`, `fontSizes`, `borderWidths`, at any depth) or under `motion.duration`. The engine gives it
 * `px` or `ms` until 1.0 and warns in development. `0` is the same with or without a unit.
 */
export const noBareThemeLength = createRule({
  name: 'no-bare-theme-length',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Write a number under a length key of a theme, or under motion.duration, with px(), rem() or ms()',
    },
    hasSuggestions: true,
    schema: [],
    messages: {
      bareLength:
        'The number {{value}} under a length key of a theme has no unit, and the engine stops giving it px in 1.0; write px({{value}}) or rem({{value}}).',
      bareDuration:
        'The number {{value}} under motion.duration has no unit, and the engine stops giving it ms in 1.0; write ms({{value}}).',
      wrapHelper: 'Write {{call}}.',
    },
  },
  create(context) {
    return findThemes(context, ({ theme, api }) => {
      walkTheme(theme, (leaf, [first, second]) => {
        const isDuration = first === 'motion' && second === 'duration'
        if (!isDuration && !LENGTH_KEYS.has(first as string)) return
        const value =
          leaf.type === 'Literal'
            ? leaf.value
            : -(leaf.argument as unknown as { value: number }).value
        if (typeof value !== 'number' || value === 0) return
        const text = String(value)
        const helper: UnitHelper = isDuration ? 'ms' : 'px'
        const fix = createCallFix(context, api, leaf, helper, text)
        context.report({
          node: leaf,
          messageId: isDuration ? 'bareDuration' : 'bareLength',
          data: { value: text },
          suggest: fix
            ? [{ messageId: 'wrapHelper', data: { call: `${helper}(${text})` }, fix }]
            : [],
        })
      })
    })
  },
})
