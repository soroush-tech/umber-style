import { createRule } from '../createRule'
import { findThemes } from '../themeObjects'
import { createCallFix } from '../unitHelpers'
import type { UnitHelper } from '../unitHelpers'
import { walkTheme } from '../themeValues'

/** A whole length or duration as text: the number, then the unit. */
const UNIT_TEXT = /^(-?(?:\d+(?:\.\d*)?|\.\d+))(px|rem|ms|s)$/

/** The helper that writes a text of `unit`, and the number it takes for `number` in that unit. */
function toCall(number: number, unit: string): { helper: UnitHelper; value: number } {
  if (unit === 's') return { helper: 'ms', value: Number((number * 1000).toPrecision(12)) }
  return { helper: unit as UnitHelper, value: number }
}

/**
 * `prefer-unit-helpers`: a length or a duration written as text in a theme (`'4px'`, `'1.5rem'`,
 * `'150ms'`, `'0.2s'`) is `px(4)`, `rem(1.5)`, `ms(150)`, `ms(200)`.
 */
export const preferUnitHelpers = createRule({
  name: 'prefer-unit-helpers',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Write a length or a duration in a theme with px(), rem() or ms(), not as text with its unit',
    },
    fixable: 'code',
    schema: [],
    messages: {
      preferHelper:
        "'{{text}}' is a length or a duration written as text in a theme; write {{call}}, which is the same text on the web and a number on React Native.",
    },
  },
  create(context) {
    return findThemes(context, ({ theme, api }) => {
      walkTheme(theme, (leaf) => {
        if (leaf.type !== 'Literal' || typeof leaf.value !== 'string') return
        const match = UNIT_TEXT.exec(leaf.value)
        if (!match) return
        const { helper, value } = toCall(Number(match[1]), match[2] as string)
        const call = `${helper}(${value})`
        const fix = createCallFix(context, api, leaf, helper, String(value))
        context.report({
          node: leaf,
          messageId: 'preferHelper',
          data: { text: leaf.value, call },
          ...(fix && { fix }),
        })
      })
    })
  },
})
