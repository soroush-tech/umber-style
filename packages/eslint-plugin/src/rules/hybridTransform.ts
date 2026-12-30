import type { Rule } from 'eslint'
import { createRule } from '../createRule'
import { findImport, findVariable } from '../findImport'
import { isUmberSource } from '../isUmberSource'
import type { Node } from '../ast'

/** The entries whose `useTransformValue` the rule reads, besides the modules of the `sources` setting. */
const HYBRID_SOURCES = new Set([
  '@umber-style/motion/react-hybrid',
  'react-hybrid-umber/motion/hooks',
  'react-hybrid-umber/motion/hooks/useTransformValue',
  'umber-style/react-hybrid/motion/hooks',
  'umber-style/react-hybrid/motion/hooks/useTransformValue',
])

/** What the rule reads of the nodes it looks at. */
interface Loose {
  type: string
  name?: string
  value?: unknown
  body?: Loose | Loose[]
  expression?: Loose
  callee?: Loose
  object?: Loose
  property?: Loose
  computed?: boolean
  arguments?: Loose[]
  init?: Loose | null
  parent?: Loose | null
  range?: [number, number]
  loc?: { start: { line: number; column: number } }
}

/** Whether `node` is a function that is written in place: an arrow or a function expression. */
function isFunction(node: Loose | undefined): node is Loose {
  return node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression'
}

/** The first statement of a function with a block body, or `undefined`. */
function firstStatement(fn: Loose): Loose | undefined {
  const { body } = fn
  return !Array.isArray(body) && body?.type === 'BlockStatement'
    ? (body.body as Loose[])[0]
    : undefined
}

/** Whether `fn` starts with the `'worklet'` directive. */
function hasWorklet(fn: Loose): boolean {
  const first = firstStatement(fn)
  return (
    first?.type === 'ExpressionStatement' &&
    first.expression?.type === 'Literal' &&
    first.expression.value === 'worklet'
  )
}

/** The name a member is read by: `value` of `x.value` and of `x['value']`; `null` when it is not a plain name. */
function memberName(node: Loose): string | null {
  const { property, computed } = node
  if (!computed && property?.type === 'Identifier') return property.name as string
  if (computed && property?.type === 'Literal' && typeof property.value === 'string') {
    return property.value
  }
  return null
}

/** The name of a call the rule says is not a worklet's: `foo()` is `foo`, `a.b()` is `a.b`, anything else `a call`. */
function calleeName(callee: Loose): string {
  if (callee.type === 'Identifier') return callee.name as string
  const name = callee.type === 'MemberExpression' ? memberName(callee) : null
  const owner = callee.object?.type === 'Identifier' ? (callee.object.name as string) : null
  return name !== null && owner !== null ? `${owner}.${name}` : 'a call'
}

/**
 * `hybrid-transform`: the function given to `useTransformValue` of `@umber-style/motion/react-hybrid`
 * (or of a module of the `sources` setting) runs on both platforms, so it must be written for the one that
 * is stricter: React Native runs it on the UI thread, as a worklet. It reports a function that does not
 * start with the `'worklet'` directive (the fix adds it), a read of `.value` (a hybrid value has `get()`
 * only), and a call that is not `<x>.get()`, `Math.*` or a function of the file that is a worklet itself.
 */
export const hybridTransform = createRule({
  name: 'hybrid-transform',
  meta: {
    type: 'problem',
    docs: {
      description:
        "The function of a hybrid useTransformValue starts with 'worklet', reads values with get() and calls nothing that cannot run on the UI thread",
    },
    fixable: 'code',
    schema: [],
    messages: {
      missingWorklet:
        "The function of useTransformValue() runs on the UI thread of React Native: its first statement must be the 'worklet' directive.",
      noValue:
        'A hybrid value has no .value: read it with get(), which works on the web and on React Native.',
      uiThread:
        "{{name}}() cannot run on the UI thread of React Native. In a 'worklet' call get(), Math.* and functions of this file that start with 'worklet'.",
    },
  },
  create(context) {
    /** The functions given to a hybrid `useTransformValue`. */
    const computes = new Set<Loose>()

    /** The function of `useTransformValue` that `node` is inside, if any. */
    const insideCompute = (node: Loose): boolean => {
      for (let current = node.parent; current; current = current.parent) {
        if (computes.has(current)) return true
      }
      return false
    }

    /** Whether `callee` is a function of this file that starts with `'worklet'`. */
    const isLocalWorklet = (callee: Loose): boolean => {
      if (callee.type !== 'Identifier') return false
      const scope = context.sourceCode.getScope(callee as unknown as Node)
      const definition = findVariable(scope, callee.name as string)?.defs[0]?.node as
        | Loose
        | undefined
      const fn = definition?.type === 'VariableDeclarator' ? definition.init : definition
      const isDeclared = fn?.type === 'FunctionDeclaration' || isFunction(fn ?? undefined)
      return isDeclared && hasWorklet(fn as Loose)
    }

    return {
      CallExpression(node) {
        const call = node as unknown as Loose
        const imported = findImport(context, call.callee as unknown as Node)
        if (imported?.imported !== 'useTransformValue') {
          // A call inside the function of a transform.
          if (!insideCompute(call)) return
          const callee = call.callee as Loose
          const isGet =
            callee.type === 'MemberExpression' &&
            memberName(callee) === 'get' &&
            call.arguments?.length === 0
          const isMath =
            callee.type === 'MemberExpression' &&
            callee.object?.type === 'Identifier' &&
            callee.object.name === 'Math'
          if (isGet || isMath || isLocalWorklet(callee)) return
          context.report({
            node,
            messageId: 'uiThread',
            data: { name: calleeName(callee) },
          })
          return
        }
        if (!HYBRID_SOURCES.has(imported.source) && isUmberSource(imported.source)) return
        const fn = call.arguments?.[0]
        if (!isFunction(fn)) return
        computes.add(fn)
        if (hasWorklet(fn)) return
        const first = firstStatement(fn)
        const body = fn.body as Loose
        context.report({
          node: fn as unknown as Rule.Node,
          messageId: 'missingWorklet',
          fix:
            body.type !== 'BlockStatement'
              ? null
              : (fixer) => {
                  const open = body.range![0] + 1
                  const isOnOwnLine =
                    first !== undefined && first.loc!.start.line > body.loc!.start.line
                  if (!isOnOwnLine)
                    return fixer.insertTextAfterRange([open - 1, open], " 'worklet';")
                  const line = context.sourceCode.lines[first.loc!.start.line - 1] as string
                  const indent = line.slice(0, first.loc!.start.column)
                  return fixer.insertTextBeforeRange(
                    first.range as [number, number],
                    `'worklet';\n${indent}`
                  )
                },
        })
      },
      MemberExpression(node) {
        const member = node as unknown as Loose
        if (memberName(member) !== 'value' || !insideCompute(member)) return
        context.report({ node, messageId: 'noValue' })
      },
    }
  },
})
