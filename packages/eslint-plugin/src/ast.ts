import type { Rule } from 'eslint'

/** A node of the syntax tree, as ESLint and oxlint give it (ESTree, with the nodes of JSX and TypeScript outside its types). */
export type Node = Parameters<Rule.RuleContext['sourceCode']['getScope']>[0]

/** The node type `T`, by its `type`: `NodeOf<'Property'>`. */
export type NodeOf<T extends Node['type']> = Extract<Node, { type: T }>

/** The nodes that only wrap an expression, in TypeScript (`as const`, `satisfies`, `!`, `<T>x`) and in parentheses. */
const WRAPPERS = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSTypeAssertion',
  'ParenthesizedExpression',
])

/** `node` with the wrappers taken off: `{ ... } as const` is the object. */
export function unwrap(node: Node): Node {
  let current = node
  while (WRAPPERS.has(current.type))
    current = (current as unknown as { expression: Node }).expression
  return current
}

/** The name a property is written with: `space` and `'space'` are `space`; a computed key that is not a literal has none. */
export function propertyName(property: NodeOf<'Property'>): string | null {
  const { key, computed } = property
  if (key.type === 'Identifier' && !computed) return key.name
  if (key.type === 'Literal') return String(key.value)
  return null
}

/** The object expression `node` is, with its wrappers off. */
export function asObject(node: Node | null | undefined): NodeOf<'ObjectExpression'> | null {
  const inner = node ? unwrap(node) : null
  return inner?.type === 'ObjectExpression' ? inner : null
}

/** The name an import specifier takes from its package: `createStyle` of `createStyle as cs`, and of `'createStyle' as cs`. */
export function importedName(specifier: NodeOf<'ImportSpecifier'>): string {
  const { imported } = specifier
  return imported.type === 'Identifier' ? imported.name : String(imported.value)
}
