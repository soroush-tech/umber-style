import type { Rule } from 'eslint'
import { unwrap } from './ast'
import type { Node } from './ast'
import { findImport } from './findImport'
import type { ImportedName } from './findImport'

/** What the callee of a call is, or the tag of a template, as far as the helpers read it. */
interface Callee {
  type: string
  callee?: Node
  tag?: Node
  object?: Node
  property?: Node
  computed?: boolean
}

/** The function a call or a tagged template calls: the callee, or the tag. */
function target(node: Node): Node {
  const { callee, tag } = node as unknown as Callee
  return (callee ?? tag) as Node
}

/**
 * The UmberStyle function a call or a tagged template calls, by the name the package exports it as:
 * `css` for `css(...)` and `css\`...\``, `U.css(...)` and a renamed import; `styled` for `styled(...)`
 * and for `styled.div(...)` and `styled.div\`...\``; `StyleSheet.create` for the member of `StyleSheet`.
 * `null` for anything else: a function of another package, a local one, a call of a call.
 */
export function umberCallName(context: Rule.RuleContext, node: Node): string | null {
  const callee = target(node)
  const direct = findImport(context, callee)
  if (direct) return direct.imported
  const { type, object, property, computed } = callee as unknown as Callee
  if (type !== 'MemberExpression' || computed) return null
  const owner = findImport(context, object as Node)?.imported
  if (owner === 'styled') return 'styled'
  const member = property as { type: string; name: string } | undefined
  return owner === 'StyleSheet' && member?.type === 'Identifier' && member.name === 'create'
    ? 'StyleSheet.create'
    : null
}

/**
 * Whether `node` makes a styled component: `styled('div')(...)`, `styled(Box)\`...\``,
 * `styled.div(...)`, any call or template that continues one of them. A name that holds one is not
 * followed here: the caller reads the `const`.
 */
export function isStyledResult(context: Rule.RuleContext, node: Node): boolean {
  let current = unwrap(node)
  while (current.type === 'CallExpression' || current.type === 'TaggedTemplateExpression') {
    if (umberCallName(context, current) === 'styled') return true
    current = unwrap(target(current))
  }
  return false
}

/** The next thing to read toward the import of a chain: the object of a member, the callee or tag of a call. */
function step(node: Node): Node {
  const { type, object } = node as unknown as Callee
  return type === 'MemberExpression' ? (object as Node) : target(node)
}

/**
 * The import an UmberStyle call comes from: `styled` of `styled('div')(...)`, `StyleSheet` of
 * `StyleSheet.create(...)`, `U` of `U.styled.div(...)`. Only for a call `umberCallName` or
 * `isStyledResult` has named: it walks the callee chain to the import, which is there.
 */
export function callImport(context: Rule.RuleContext, node: Node): ImportedName {
  for (let current = target(node); ; current = step(current)) {
    const found = findImport(context, current)
    if (found) return found
  }
}
