// The pure part of the public-types check of scripts/smoke-packed.mjs (#108): the types that the built
// declarations of an entry name from `@umber-style/core` (and `@umber-style/core/internal`) and the
// entry does not export. Paths and a reader in, names out: the smoke test reads the files.

import { dirname, join } from 'node:path'
import { readRelativeImports } from './client-size.mjs'

const CORE = String.raw`@umber-style\/core(?:\/internal)?`
// `import { A, type B as C } from "@umber-style/core"`: the clause up to the closing brace.
const IMPORT_CLAUSE = new RegExp(
  String.raw`import\s*(?:type\s+)?\{([^}]*)\}\s*from\s*["']${CORE}["']`,
  'g'
)
// `import("@umber-style/core").Name`, as the declaration emit writes a type it did not import.
const INLINE_IMPORT = new RegExp(String.raw`import\(["']${CORE}["']\)\.([\w$]+)`, 'g')
// `export { a, type B as C }` and `export type { D }`, with or without `from`.
const EXPORT_CLAUSE = /export\s+(?:type\s+)?\{([^}]*)\}/g
// `export declare const x`, `export interface Y`, `export type Z =`.
const EXPORT_DECLARATION =
  /export\s+(?:declare\s+)?(?:const|let|var|function|class|interface|type|enum)\s+([\w$]+)/g

/** The specifiers of a clause (`a, type B as C`) as `{ name, exported }`, `type` dropped. */
function readClause(clause) {
  return clause
    .split(',')
    .map((specifier) => specifier.trim().replace(/^type\s+/, ''))
    .filter((specifier) => specifier !== '')
    .map((specifier) => {
      const [name, exported = name] = specifier.split(/\s+as\s+/)
      return { name, exported }
    })
}

/** The first group of every match of `pattern` in `source`. */
const matchAll = (source, pattern) => Array.from(source.matchAll(pattern), (match) => match[1])

/**
 * The names that `source` names from the core, as the core declares them (`Theme as Theme$1` is
 * `Theme`): the named imports and the inline `import("...")` types, sorted, once each.
 */
export function readCoreNames(source) {
  const imported = matchAll(source, IMPORT_CLAUSE).flatMap((clause) =>
    readClause(clause).map(({ name }) => name)
  )
  return [...new Set([...imported, ...matchAll(source, INLINE_IMPORT)])].sort()
}

/** The names that `source` exports: its export clauses and its exported declarations. */
export function readExportedNames(source) {
  const clauses = matchAll(source, EXPORT_CLAUSE).flatMap((clause) =>
    readClause(clause).map(({ exported }) => exported)
  )
  return new Set([...clauses, ...matchAll(source, EXPORT_DECLARATION)])
}

/** The declaration file that a built ES module specifier (`./types.mjs`) is written in. */
const toDeclaration = (specifier) => specifier.replace(/\.mjs$/, '.d.mts')

/**
 * The names that the declaration file `entry` and the files it reaches through relative imports
 * name from the core, and `entry` does not export, sorted. A library that hands on an API as a value
 * gets declarations that name these types, and cannot resolve them when it does not depend on the
 * core. `read` returns the text of a path. With `isShallow`, only `entry` is read: an entry that
 * imports one type from a file of types does not export what that file names for the rest.
 */
export function findUnexportedCoreTypes(entry, read, { isShallow = false } = {}) {
  const seen = new Set()
  const named = new Set()
  const pending = [entry]
  while (pending.length > 0) {
    const file = pending.pop()
    if (seen.has(file)) continue
    seen.add(file)
    const source = read(file)
    for (const name of readCoreNames(source)) named.add(name)
    if (isShallow) break
    for (const specifier of readRelativeImports(source))
      pending.push(join(dirname(file), toDeclaration(specifier)))
  }
  const exported = readExportedNames(read(entry))
  return [...named].filter((name) => !exported.has(name)).sort()
}
