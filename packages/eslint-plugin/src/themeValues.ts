import { propertyName, unwrap } from './ast'
import type { Node, NodeOf } from './ast'

/** A value written in a theme: a literal, or a minus sign before a number literal (`-4`). */
export type ThemeLeaf = NodeOf<'Literal' | 'UnaryExpression'>

/** Whether `value` is a minus sign before a number literal. */
function isNegativeNumber(value: Node): boolean {
  if (value.type !== 'UnaryExpression' || value.operator !== '-') return false
  const { argument } = value
  return argument.type === 'Literal' && typeof argument.value === 'number'
}

/** The values inside an object (by property, with its key added to the path) or an array (the same path); none for any other node. */
function childrenOf(value: Node, path: readonly string[]): [Node, readonly string[]][] {
  const children: [Node, readonly string[]][] = []
  if (value.type === 'ObjectExpression') {
    for (const property of value.properties) {
      if (property.type === 'Property') {
        children.push([property.value, [...path, propertyName(property) ?? '']])
      }
    }
  } else if (value.type === 'ArrayExpression') {
    for (const element of value.elements) {
      if (element && element.type !== 'SpreadElement') children.push([element, path])
    }
  }
  return children
}

/**
 * Calls `visit` with each literal of a theme object, and the keys that lead to it from the top of the
 * theme (`['space', 'icon']` for `space: { icon: 16 }`; an array adds no key). A negative number is
 * one leaf, the unary expression (a minus before anything but a number is not entered). What is not an object, an array or a literal is not entered: a call,
 * a function, an identifier, a template, a spread. A computed key that is not a literal is the empty key.
 */
export function walkTheme(
  theme: NodeOf<'ObjectExpression'>,
  visit: (leaf: ThemeLeaf, path: readonly string[]) => void
): void {
  const walk = (node: Node, path: readonly string[]) => {
    const value = unwrap(node)
    if (value.type === 'Literal' || isNegativeNumber(value)) {
      visit(value as ThemeLeaf, path)
      return
    }
    for (const [child, childPath] of childrenOf(value, path)) walk(child, childPath)
  }
  walk(theme, [])
}
