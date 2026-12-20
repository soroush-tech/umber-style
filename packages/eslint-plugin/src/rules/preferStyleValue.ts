import type { Rule } from 'eslint'
import { propertyName, unwrap } from '../ast'
import type { Node, NodeOf } from '../ast'
import { createRule } from '../createRule'
import { findImport, findVariable } from '../findImport'
import { isStyledResult } from '../umberCalls'

/** What the rule reads of the nodes of an expression and of JSX. */
interface Loose {
  type: string
  name?: string | Loose
  object?: Loose
  expressions?: Loose[]
  left?: Loose
  right?: Loose
  init?: Loose | null
  callee?: Loose
  value?: Loose | null
  expression?: Loose
  attributes?: Loose[]
}

/** Whether the variable of `name` is made by `useStyleValue` or by a literal or a function: not a value of props or state. */
function isConstantInit(context: Rule.RuleContext, init: Loose | null | undefined): boolean {
  if (!init) return false
  if (
    init.type === 'Literal' ||
    init.type === 'ArrowFunctionExpression' ||
    init.type === 'FunctionExpression'
  )
    return true
  return (
    init.type === 'CallExpression' &&
    findImport(context, init.callee as unknown as Node)?.imported === 'useStyleValue'
  )
}

/**
 * Whether the value of a style property comes from props or state: a name declared inside a function
 * (a parameter, or a variable the function makes), read plainly, as a member, in a template or in a
 * sum. A name of the module, an import, a literal, a call and a function are not.
 */
function isDynamic(context: Rule.RuleContext, node: Node): boolean {
  const value = unwrap(node) as unknown as Loose
  if (value.type === 'MemberExpression') return isDynamic(context, value.object as unknown as Node)
  if (value.type === 'TemplateLiteral')
    return (value.expressions as Loose[]).some((each) =>
      isDynamic(context, each as unknown as Node)
    )
  if (value.type === 'BinaryExpression')
    return [value.left, value.right].some((each) => isDynamic(context, each as unknown as Node))
  if (value.type !== 'Identifier') return false
  const variable = findVariable(
    context.sourceCode.getScope(value as unknown as Node),
    value.name as string
  )
  const definition = variable?.defs[0]
  if (!variable || !definition || definition.type === 'ImportBinding') return false
  let inFunction = false
  for (let scope: typeof variable.scope | null = variable.scope; scope; scope = scope.upper) {
    inFunction ||= scope.type === 'function'
  }
  if (!inFunction) return false
  return !(
    definition.type === 'Variable' && isConstantInit(context, definition.node.init as Loose | null)
  )
}

/** The object given to a `style` attribute (`style={{ ... }}`); `null` for another attribute or another value. */
function styleObject(attribute: Loose): NodeOf<'ObjectExpression'> | null {
  if (attribute.type !== 'JSXAttribute' || (attribute.name as Loose).name !== 'style') return null
  const expression = attribute.value?.expression
  const style = expression ? unwrap(expression as unknown as Node) : null
  return style?.type === 'ObjectExpression' ? style : null
}

/**
 * `prefer-style-value`: the `style` prop of a styled component of the file, given an object that has a
 * value from props or state. Each value makes a class of its own; `useStyleValue` writes the class once
 * and changes a variable.
 */
export const preferStyleValue = createRule({
  name: 'prefer-style-value',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Give a value from props or state to the style of a styled component with useStyleValue, not as a plain value: each value makes a class',
    },
    schema: [],
    messages: {
      preferStyleValue:
        '{{property}} is given a value from props or state, so each value makes a class of its own; for a number or a percentage that changes often, hold it in useStyleValue, which writes the class once and changes a variable.',
    },
  },
  create(context) {
    /** Whether the name of a JSX element is a `const` of this file that holds a styled component. */
    const isStyledElement = (name: Loose): boolean => {
      if (name.type !== 'JSXIdentifier') return false
      const definition = findVariable(
        context.sourceCode.getScope(name as unknown as Node),
        name.name as string
      )?.defs[0]
      if (definition?.type !== 'Variable' || definition.parent.kind !== 'const') return false
      const { init } = definition.node
      return !!init && isStyledResult(context, init as Node)
    }
    return {
      JSXOpeningElement(node: Rule.Node) {
        const { name, attributes } = node as unknown as Loose & { name: Loose }
        if (!isStyledElement(name)) return
        for (const attribute of attributes as Loose[]) {
          const style = styleObject(attribute)
          if (!style) continue
          for (const property of style.properties) {
            if (property.type !== 'Property' || !isDynamic(context, property.value)) continue
            const key = propertyName(property)
            context.report({
              node: property,
              messageId: 'preferStyleValue',
              data: { property: key ?? 'A property' },
            })
          }
        }
      },
    }
  },
})
