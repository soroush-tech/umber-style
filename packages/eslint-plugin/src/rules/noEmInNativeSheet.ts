import { unwrap } from '../ast'
import type { Node, NodeOf } from '../ast'
import { createRule } from '../createRule'
import { callImport, umberCallName } from '../umberCalls'

/** A length in `em` as the whole text of a value, as React Native reads it. */
const EM_TEXT = /^\s*-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?em\s*$/i

/** A declaration of a `css` template whose whole value is a length in `em`; `(min-width: 30em)` is not one. */
const EM_DECLARATION = /:\s*-?(?:\d+(?:\.\d*)?|\.\d+)em\s*(?:[;}]|$)/i

/** The calls that make or apply the styles of a sheet. */
const SHEET_CALLS = new Set(['StyleSheet.create', 'css', 'useStyle', 'apply'])

/**
 * A module whose styles run on React Native: `@umber-style/react-native`, `umber-style/react-native`,
 * `umber-style/react-hybrid`, `react-native-umber`, `react-hybrid-umber`, and a module of the `sources`
 * setting named the same way.
 */
const NATIVE_SOURCE = /react-(?:native|hybrid)$|^(?:react-native|react-hybrid)-umber$/

/** The values a `const` can hold that are styles written there; any other call makes something else. */
const WRITTEN = new Set([
  'ObjectExpression',
  'ArrayExpression',
  'ArrowFunctionExpression',
  'FunctionExpression',
  'ConditionalExpression',
  'LogicalExpression',
  'Literal',
])

/** What the rule reads of a node above an em. */
interface Loose {
  type: string
  parent?: Loose
  callee?: Loose
  tag?: Loose
  init?: Loose
  kind?: string
  key?: { type: string; name?: string }
}

/**
 * `no-em-in-native-sheet`: a length in `em` (`em()` or `'<n>em'`) in `StyleSheet.create`, `css()`,
 * `useStyle()` or `apply()` of React Native or of the hybrid entry. A sheet is made before any element,
 * so there is no font size to read an em against, and the value is left out.
 */
export const noEmInNativeSheet = createRule({
  name: 'no-em-in-native-sheet',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not write a length in em in a style sheet of React Native or the hybrid entry: write it in a styled component',
    },
    schema: [],
    messages: {
      emInSheet:
        "An em can't be resolved in a style sheet on React Native (it has no element font size), so the value is left out; move the style into a styled component, where it resolves against the element's font size.",
    },
  },
  create(context) {
    const { sourceCode } = context

    const isNativeSheet = (node: Loose): boolean => {
      if (node.type !== 'CallExpression' && node.type !== 'TaggedTemplateExpression') return false
      const call = node as unknown as Node
      return (
        SHEET_CALLS.has(umberCallName(context, call) ?? '') &&
        NATIVE_SOURCE.test(callImport(context, call).source)
      )
    }

    /**
     * Whether `start` ends up in a native sheet: written in the call, or in a `const` of the file that
     * is given to it. A `web` part is left out on React Native, so an em there is the web's.
     */
    const isInSheet = (start: Loose, seen = new Set<Loose>()): boolean => {
      let child = start
      for (let parent = child.parent; parent; child = parent, parent = child.parent) {
        if (parent.type === 'Property' && parent.key?.name === 'web') return false
        if (isNativeSheet(parent) && child !== parent.callee && child !== parent.tag) return true
        if (child === parent.init && parent.parent?.kind === 'const') {
          const value = unwrap(child as unknown as Node) as unknown as Loose
          if (seen.has(parent) || !(value === start || WRITTEN.has(value.type))) return false
          seen.add(parent)
          return sourceCode
            .getDeclaredVariables(parent as unknown as Node)
            .some(({ references }) =>
              references.some(({ identifier }) => isInSheet(identifier as unknown as Loose, seen))
            )
        }
      }
      return false
    }

    const check = (node: Node) => {
      if (isInSheet(node as unknown as Loose)) context.report({ node, messageId: 'emInSheet' })
    }

    return {
      CallExpression(node) {
        if (umberCallName(context, node) === 'em') check(node)
      },
      Literal(node) {
        if (typeof node.value === 'string' && EM_TEXT.test(node.value)) check(node)
      },
      TemplateElement(node) {
        const element = node as unknown as NodeOf<'TemplateElement'>
        if (EM_DECLARATION.test(element.value.raw)) check(node as unknown as Node)
      },
    }
  },
})
