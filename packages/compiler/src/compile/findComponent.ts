import type { ESTree } from 'vite'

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

/** The names in the module of `styled` of the `bindings`. */
function readStyledNames(body: ESTree.Program['body'], bindings: readonly string[]): Set<string> {
  const names = body.flatMap((statement) => {
    if (statement.type !== 'ImportDeclaration' || !bindings.includes(statement.source.value)) {
      return []
    }
    return statement.specifiers.flatMap((specifier) =>
      specifier.type === 'ImportSpecifier' && readName(specifier.imported) === 'styled'
        ? [specifier.local.name]
        : []
    )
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

/**
 * Where the export `name` of a module gets its value: the initialiser of a top-level `const`, or the
 * expression of a default export. Undefined for any other, as its value may be another one later or be
 * made in another module.
 */
export function findComponent(
  { body }: ESTree.Program,
  name: string,
  bindings: readonly string[]
): FoundComponent | undefined {
  let local: string | undefined
  let value: ESTree.Expression | undefined
  const constants = new Map<string, ESTree.Expression>()
  for (const statement of body) {
    const isExport = statement.type === 'ExportNamedDeclaration'
    const node = isExport ? statement.declaration : statement
    if (node?.type === 'VariableDeclaration' && node.kind === 'const') {
      for (const { id, init } of node.declarations) {
        if (id.type !== 'Identifier') continue
        constants.set(id.name, init as ESTree.Expression)
        if (isExport && id.name === name) local = name
      }
    }
    if (isExport && !statement.source) {
      const found = statement.specifiers.find(({ exported }) => readName(exported) === name)
      if (found) local = readName(found.local)
    }
    if (statement.type === 'ExportDefaultDeclaration' && name === 'default') {
      const made = statement.declaration as ESTree.Expression
      local = made.type === 'Identifier' ? made.name : 'default'
      value = made
    }
  }
  if (local === undefined) return undefined
  const init = local === 'default' ? value : constants.get(local)
  if (init === undefined) return undefined
  const { start, end } = init
  const called = readCalled(init)
  const isStyledCall = called !== undefined && readStyledNames(body, bindings).has(called)
  return { local, start, end, isStyledCall }
}
