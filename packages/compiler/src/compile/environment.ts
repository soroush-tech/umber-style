import { type ESTree, isCSSRequest } from 'vite'

/**
 * What gives another value in Node than in a browser, or at another time, without an error: a style that
 * depends on it may have another base in the browser. A plain use of `window` or `document` is not here: it
 * throws in Node.
 */
const ENVIRONMENT = [
  /\btypeof\s+(?:window|document|self|process|matchMedia)\b/,
  /\b(?:globalThis|navigator|localStorage|sessionStorage|crypto|performance)\b/,
  /\benv\.SSR\b|import[._]meta(?:__)?\.(?:hot|url|dirname|filename)\b/,
  /\b(?:Math\.random|new Date|Date\.now)\b/,
]

/** What `code` reads first of where or when it runs, as it is written there; undefined when nothing. */
export function findEnvironmentRead(code: string): string | undefined {
  const [first] = ENVIRONMENT.map((pattern) => pattern.exec(code))
    .filter((match) => match !== null)
    .sort((a, b) => a.index - b.index)
  // In a module that Vite prepared for Node, `import.meta` is `__vite_ssr_import_meta__`.
  return first?.[0].replace('import_meta__', 'import.meta')
}

/**
 * Whether an import of `id` gives what the build may name or write in another way than the run in Node: the
 * class names of a CSS module, or the text or the address of a CSS file.
 */
export function isStyleValue(id: string): boolean {
  return isCSSRequest(id) && /\.module\.|[?&](?:inline|url)\b/.test(id)
}

/** The import of such a value that `code`, a part of the module `body`, uses; undefined when none. */
export function findStyleValue(code: string, { body }: ESTree.Program): string | undefined {
  const words = new Set(readWords(code))
  for (const statement of body) {
    if (statement.type !== 'ImportDeclaration' || !isStyleValue(statement.source.value)) continue
    if (statement.specifiers.some(({ local }) => words.has(local.name))) {
      return `the CSS file ${statement.source.value}`
    }
  }
  return undefined
}

/** The words of `code`, those in a string or a comment too: every name it uses is among them. */
export function readWords(code: string): string[] {
  return [...code.matchAll(/[\w$]+/g)].map(([word]) => word)
}

/** The names that a top-level statement declares, when that is all it does; undefined for any other. */
function readDeclared(statement: ESTree.Program['body'][number]): string[] | undefined {
  const node =
    statement.type === 'ExportNamedDeclaration' ? (statement.declaration ?? statement) : statement
  // It gives names to other modules, and uses none here.
  if (node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration') return []
  if (node.type === 'FunctionDeclaration') return [(node.id as ESTree.BindingIdentifier).name]
  if (node.type !== 'VariableDeclaration' || node.kind !== 'const') return undefined
  const names = node.declarations.flatMap(({ id }) => (id.type === 'Identifier' ? [id.name] : []))
  return names.length === node.declarations.length ? names : undefined
}

/**
 * The part of a module that the value of its top-level name `name` can depend on: the declarations it
 * names, those that they name, and every statement that is more than a declaration.
 */
export function readDependencies(code: string, { body }: ESTree.Program, name: string): string {
  const waiting = new Set<{ names: string[]; text: string }>()
  const taken: string[] = []
  for (const statement of body) {
    const text = code.slice(statement.start, statement.end)
    const names = readDeclared(statement)
    if (names) waiting.add({ names, text })
    else taken.push(text)
  }
  const used = new Set([name, ...taken.flatMap(readWords)])
  // A set also gives what is added to it while it is read.
  for (const word of used) {
    for (const declaration of waiting) {
      if (!declaration.names.includes(word)) continue
      waiting.delete(declaration)
      taken.push(declaration.text)
      for (const next of readWords(declaration.text)) used.add(next)
    }
  }
  return taken.join('\n')
}
