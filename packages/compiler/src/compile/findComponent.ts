import type { ESTree } from 'vite'
import { DEFAULT_STYLED_ENTRY } from './packageNames'

/** Where the value of an export is made in the code of its module. */
export interface FoundComponent {
  /** The name it has in the module (`default` for an expression that is the default export). */
  readonly local: string
  readonly start: number
  readonly end: number
  /** Whether it is a call of the `styled` of the binding, which does nothing but make a component. */
  readonly isStyledCall: boolean
}

/** The name of an export or import, written as a name or as text. */
export function readName(node: ESTree.ModuleExportName): string {
  return node.type === 'Literal' ? node.value : node.name
}

/** The names in the module of `styled` from one of `entries`. */
function readStyledNames(body: ESTree.Program['body'], entries: readonly string[]): Set<string> {
  const names = body.flatMap((statement) => {
    if (statement.type !== 'ImportDeclaration' || !entries.includes(statement.source.value)) {
      return []
    }
    const exports =
      statement.source.value === DEFAULT_STYLED_ENTRY ? ['styled', 'default'] : ['styled']
    return statement.specifiers.flatMap((specifier) => {
      if (specifier.type === 'ImportNamespaceSpecifier') return []
      const isNamed = specifier.type === 'ImportSpecifier'
      const imported = isNamed ? readName(specifier.imported) : 'default'
      return exports.includes(imported) ? [specifier.local.name] : []
    })
  })
  return new Set(names)
}

/** The name that the call `node` starts with: `styled` of `styled.a(...)` and of `styled('a')(...)`; undefined for anything else. */
function readCalled(node: ESTree.Expression): string | undefined {
  if (node.type !== 'CallExpression') return undefined
  let callee: ESTree.Expression = node
  while (callee.type === 'CallExpression' || callee.type === 'MemberExpression') {
    callee = (callee.type === 'CallExpression' ? callee.callee : callee.object) as ESTree.Expression
  }
  return callee.type === 'Identifier' ? callee.name : undefined
}

/** The values of the top-level `const`s of a module, by name, and that of its default export as `default`. */
function readValues(body: ESTree.Program['body']): Map<string, ESTree.Expression> {
  const values = new Map<string, ESTree.Expression>()
  for (const statement of body) {
    if (statement.type === 'ExportDefaultDeclaration') {
      values.set('default', statement.declaration as ESTree.Expression)
      continue
    }
    const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
    if (node?.type !== 'VariableDeclaration' || node.kind !== 'const') continue
    for (const { id, init } of node.declarations) {
      if (id.type === 'Identifier') values.set(id.name, init as ESTree.Expression)
    }
  }
  return values
}

/** The name in the module of what `statement` exports as `name`; undefined when it does not. */
function readLocal(statement: ESTree.Program['body'][number], name: string): string | undefined {
  if (statement.type === 'ExportDefaultDeclaration' && name === 'default') {
    const { declaration } = statement
    return declaration.type === 'Identifier' ? declaration.name : 'default'
  }
  if (statement.type !== 'ExportNamedDeclaration' || statement.source) return undefined
  const { declaration, specifiers } = statement
  if (declaration?.type === 'VariableDeclaration') {
    const isDeclared = declaration.declarations.some(
      ({ id }) => id.type === 'Identifier' && id.name === name
    )
    return isDeclared ? name : undefined
  }
  const found = specifiers.find(({ exported }) => readName(exported) === name)
  return found && readName(found.local)
}

/**
 * Where the export `name` of a module gets its value: the initialiser of a top-level `const`, or the
 * expression of a default export. Undefined for any other, as its value may be another one later or be
 * made in another module. `entries` are those that `styled` may be imported from.
 */
export function findComponent(
  { body }: ESTree.Program,
  name: string,
  entries: readonly string[]
): FoundComponent | undefined {
  // A module exports a name once.
  const [local] = body.flatMap((statement) => readLocal(statement, name) ?? [])
  const value = readValues(body).get(local)
  if (value === undefined) return undefined
  const { start, end } = value
  const called = readCalled(value)
  const isStyledCall = called !== undefined && readStyledNames(body, entries).has(called)
  return { local, start, end, isStyledCall }
}
