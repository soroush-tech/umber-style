import type { Scope } from 'eslint'
import { createRule } from '../createRule'
import { findImport, findVariable } from '../findImport'
import type { Node } from '../ast'
import { umberCallName } from '../umberCalls'

/** What the rule reads of the nodes it climbs through. */
interface Loose {
  type: string
  name?: string
  id?: Loose
  init?: Loose | null
  callee?: Loose
  elements?: (Loose | null)[]
  key?: Loose
  value?: Loose
  property?: Loose
  computed?: boolean
  parent?: Loose | null
}

/**
 * Whether `call` (a `css(...)`) is part of the `className` of a plain element: climbing from it, the
 * first attribute is `className`, and its element is a lowercase tag (`<div>`, not `<Box>`).
 */
function isOnPlainClassName(call: Loose): boolean {
  for (let current = call.parent; current; current = current.parent) {
    if (current.type !== 'JSXAttribute') continue
    const element = (current.parent as unknown as { name: Loose }).name
    const attribute = (current as unknown as { name: Loose }).name
    return (
      attribute.name === 'className' &&
      element.type === 'JSXIdentifier' &&
      /^[a-z]/.test(element.name as string)
    )
  }
  return false
}

/**
 * `no-live-value-on-plain-element`: the value `useStyleValue` returns, read inside `apply(...)`, or
 * inside a `css(...)` that is the `className` of a plain element. The engine writes a live value on
 * the elements of styled components; where it cannot see the element it keeps the value in a rule on
 * `:root`, and each change makes the browser recheck every element.
 */
export const noLiveValueOnPlainElement = createRule({
  name: 'no-live-value-on-plain-element',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not read a useStyleValue value in apply() or in the css() class of a plain element: give it to a styled component',
    },
    schema: [],
    messages: {
      plainElement:
        'The useStyleValue value {{name}} is read in {{call}}() for a plain element, where the engine cannot write it on the element; it keeps a rule on :root and each change makes the browser recheck every element. Give it to the style of a styled component instead.',
    },
  },
  create(context) {
    /** The variables that hold a live value: the first element of the tuple, or the whole result. */
    const live = new Set<Scope.Variable>()
    const reported = new WeakSet<object>()

    return {
      VariableDeclarator(node) {
        const { init, id } = node as unknown as Loose
        if (init?.type !== 'CallExpression') return
        if (findImport(context, init.callee as unknown as Node)?.imported !== 'useStyleValue')
          return
        const target = id?.type === 'ArrayPattern' ? id.elements?.[0] : id
        if (target?.type !== 'Identifier') return
        const variable = findVariable(context.sourceCode.getScope(node), target.name as string)
        live.add(variable as Scope.Variable)
      },
      Identifier(node) {
        if (live.size === 0 || reported.has(node)) return
        // The key of `{ width: 1 }` and the member of `a.width` are names, not reads.
        const { parent } = node as unknown as Loose
        const isKey =
          parent?.type === 'Property' &&
          parent.key === (node as unknown as Loose) &&
          parent.value !== parent.key &&
          !parent.computed
        const isMember =
          parent?.type === 'MemberExpression' &&
          parent.property === (node as unknown as Loose) &&
          !parent.computed
        if (isKey || isMember) return
        const variable = findVariable(context.sourceCode.getScope(node), node.name)
        if (!variable || !live.has(variable)) return
        for (let current = parent; current; current = current.parent) {
          if (current.type !== 'CallExpression' && current.type !== 'TaggedTemplateExpression')
            continue
          const call = umberCallName(context, current as unknown as Node)
          if (call === 'apply' || (call === 'css' && isOnPlainClassName(current))) {
            reported.add(node)
            context.report({ node, messageId: 'plainElement', data: { name: node.name, call } })
            return
          }
        }
      },
    }
  },
})
