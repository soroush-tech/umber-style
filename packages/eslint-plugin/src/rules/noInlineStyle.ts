import type { Rule } from 'eslint'
import { createRule } from '../createRule'

/** What the rule reads of the opening tag of JSX and of its attributes. */
interface Opening {
  name: { type: string; name?: string }
  attributes: { type: string; name: { name: unknown } }[]
}

/**
 * `no-inline-style`: a `style` attribute on a plain element of JSX (`<div style={...}>`), whatever its
 * value. The project writes no inline styles: a style is a class, from a styled component or a sheet
 * entry. The `style` of a component (a capital letter, or a member name) is not read: for a styled
 * component it is the engine's own API.
 */
export const noInlineStyle = createRule({
  name: 'no-inline-style',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Do not give a style attribute to a plain element: use a styled component or a sheet entry',
    },
    schema: [],
    messages: {
      inlineStyle:
        'A style attribute on <{{tag}}> is an inline style; write the style as a styled component or a sheet entry, which the engine turns into a class.',
    },
  },
  create(context) {
    return {
      JSXOpeningElement(node: Rule.Node) {
        const { name, attributes } = node as unknown as Opening
        if (name.type !== 'JSXIdentifier' || !/^[a-z]/.test(name.name as string)) return
        for (const attribute of attributes) {
          if (attribute.type === 'JSXAttribute' && attribute.name.name === 'style') {
            context.report({
              node: attribute as unknown as Rule.Node,
              messageId: 'inlineStyle',
              data: { tag: name.name as string },
            })
          }
        }
      },
    }
  },
})
