import { createRule } from '../createRule'
import { findThemes } from '../themeObjects'
import { createCallFix } from '../unitHelpers'
import type { UnitHelper } from '../unitHelpers'
import { walkTheme } from '../themeValues'

/** A whole length or duration as text: the number, then the unit, which is the name of its helper. */
const UNIT_TEXT = /^(-?(?:\d+(?:\.\d*)?|\.\d+))(px|rem|em|ms|s)$/

/**
 * `prefer-unit-helpers`: a length or a duration written as text in a theme (`'4px'`, `'1.5rem'`,
 * `'-0.05em'`, `'150ms'`, `'0.2s'`) is `px(4)`, `rem(1.5)`, `em(-0.05)`, `ms(150)`, `s(0.2)`: the
 * helper of the unit it is written in.
 */
export const preferUnitHelpers = createRule({
  name: 'prefer-unit-helpers',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Write a length or a duration in a theme with px(), rem(), em(), ms() or s(), not as text with its unit',
    },
    fixable: 'code',
    schema: [],
    messages: {
      preferHelper:
        "'{{text}}' is a length or a duration written as text in a theme; write {{call}}, which is the same text on the web and a number on React Native.",
      preferEm:
        "'{{text}}' is a length written as text in a theme; write {{call}}, which is the same text on the web, and which a styled component on React Native reads against the font size.",
    },
  },
  create(context) {
    return findThemes(context, ({ theme, api }) => {
      walkTheme(theme, (leaf) => {
        if (leaf.type !== 'Literal' || typeof leaf.value !== 'string') return
        const match = UNIT_TEXT.exec(leaf.value)
        if (!match) return
        const value = Number(match[1])
        const helper = match[2] as UnitHelper
        const call = `${helper}(${value})`
        const fix = createCallFix(context, api, leaf, helper, String(value))
        context.report({
          node: leaf,
          messageId: helper === 'em' ? 'preferEm' : 'preferHelper',
          data: { text: leaf.value, call },
          ...(fix && { fix }),
        })
      })
    })
  },
})
