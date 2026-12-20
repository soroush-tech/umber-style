import { createRule } from '../createRule'
import {
  functionName,
  holdsJsx,
  isComponentName,
  isFunction,
  isHookName,
  isUseMemoCallback,
  parentOf,
} from '../components'
import type { Node } from '../ast'
import { umberCallName } from '../umberCalls'

/** The functions that make a component or a class, by the name the packages export them as. */
const MAKERS = new Set(['styled', 'css', 'keyframes', 'StyleSheet.create'])

/**
 * `no-styled-in-render`: `styled(...)`, `styled.x`, `css(...)`, `keyframes(...)` and `StyleSheet.create(...)`
 * called inside a function component or a hook. Each render makes a new component or class there.
 * The callback of `useMemo` is allowed: it makes the style once, on purpose.
 */
export const noStyledInRender = createRule({
  name: 'no-styled-in-render',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not call styled, css, keyframes or StyleSheet.create inside a component or a hook: move it to module scope',
    },
    schema: [],
    messages: {
      inRender:
        '{{name}} inside a component or a hook makes a new component or class on each render; move it to module scope (or into useMemo).',
    },
  },
  create(context) {
    /** The functions that return JSX, found as the tree is read. */
    const returnsJsx = new WeakSet<object>()
    /** The calls to judge once the whole file is read: a function may return its JSX after the call. */
    const calls: { node: Node; name: string }[] = []

    const nearestFunction = (node: Node): Node | null => {
      for (let current = parentOf(node); current; current = parentOf(current)) {
        if (isFunction(current)) return current
      }
      return null
    }
    const call = (node: Node) => {
      const name = umberCallName(context, node)
      if (name !== null && MAKERS.has(name)) calls.push({ node, name })
    }

    return {
      CallExpression: call,
      TaggedTemplateExpression: call,
      ReturnStatement(node) {
        const fn = holdsJsx(node.argument as Node | null) ? nearestFunction(node) : null
        if (fn) returnsJsx.add(fn)
      },
      ArrowFunctionExpression(node) {
        if (node.expression && holdsJsx(node.body as Node)) returnsJsx.add(node)
      },
      'Program:exit'() {
        for (const { node, name } of calls) {
          for (let fn = nearestFunction(node); fn; fn = nearestFunction(fn)) {
            if (isUseMemoCallback(fn)) break
            const known = functionName(fn)
            if (known && (isHookName(known) || (isComponentName(known) && returnsJsx.has(fn)))) {
              context.report({ node, messageId: 'inRender', data: { name } })
              break
            }
          }
        }
      },
    }
  },
})
