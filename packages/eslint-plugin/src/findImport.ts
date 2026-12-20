import type { Rule, Scope } from 'eslint'
import { importedName } from './ast'
import type { Node, NodeOf } from './ast'
import { isUmberSource, listedSources } from './isUmberSource'

/** What an identifier is imported as: from which UmberStyle package, under which name there, and by which import. */
export interface ImportedName {
  /** The package: `umber-style/react`, `@umber-style/core`. */
  source: string
  /** The name the package exports it as, whatever it is called here. */
  imported: string
  /** The specifier that binds it: a named one, or the namespace that a member was read from. */
  specifier: NodeOf<'ImportSpecifier' | 'ImportNamespaceSpecifier'>
  declaration: NodeOf<'ImportDeclaration'>
}

/** The variable `name` is at `scope`: the nearest one up the chain of scopes. */
export function findVariable(scope: Scope.Scope | null, name: string): Scope.Variable | null {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name)
    if (variable) return variable
  }
  return null
}

/** A name read as an identifier, or as the object of a member (`U` of `U.createStyle`, in code and in JSX). */
interface Reading {
  name: string
  /** The member read from the name, when there is one. */
  member: string | null
}

/** What `node` reads: an identifier, or `object.member` with a plain identifier on each side, in code or in JSX. */
function read(node: Node): Reading | null {
  const loose = node as unknown as {
    type: string
    name?: string
    computed?: boolean
    object?: { type: string; name?: string }
    property?: { type: string; name?: string }
  }
  if (loose.type === 'Identifier' || loose.type === 'JSXIdentifier') {
    return { name: loose.name as string, member: null }
  }
  const { object, property } = loose
  const isMember =
    (loose.type === 'MemberExpression' && !loose.computed && property?.type === 'Identifier') ||
    (loose.type === 'JSXMemberExpression' && property?.type === 'JSXIdentifier')
  const isPlain = object?.type === 'Identifier' || object?.type === 'JSXIdentifier'
  if (!isMember || !isPlain) return null
  return { name: object?.name as string, member: property?.name as string }
}

/**
 * Where `node` was imported from, when it is an identifier bound by an import from an UmberStyle
 * package: `createStyle`, `cs` (`import { createStyle as cs }`), or `U.createStyle` (`import * as U`).
 * `null` for anything else: another package, a local binding, a `require`, a default import.
 */
export function findImport(context: Rule.RuleContext, node: Node): ImportedName | null {
  const reading = read(node)
  if (!reading) return null
  const variable = findVariable(context.sourceCode.getScope(node), reading.name)
  const definition = variable?.defs[0]
  if (definition?.type !== 'ImportBinding') return null
  const declaration = definition.parent as NodeOf<'ImportDeclaration'>
  const specifier = definition.node as NodeOf<
    'ImportSpecifier' | 'ImportNamespaceSpecifier' | 'ImportDefaultSpecifier'
  >
  const source = declaration.source.value as string
  if (!isUmberSource(source, listedSources(context)) || specifier.type === 'ImportDefaultSpecifier')
    return null
  if (specifier.type === 'ImportNamespaceSpecifier') {
    return reading.member === null
      ? null
      : { source, imported: reading.member, specifier, declaration }
  }
  if (reading.member !== null) return null
  return { source, imported: importedName(specifier), specifier, declaration }
}
