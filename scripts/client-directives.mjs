// The pure part of the 'use client' check of scripts/smoke-packed.mjs (#148): which source files of a
// package are client modules, and whether the files built from them still say so. Text in, lines out:
// the smoke test reads the files.

const SOURCE_EXTENSION = /\.tsx?$/
const NOT_SHIPPED = ['.test.', '.bench.', '.d.ts']
// Made from its code point, so that no editor writes the invisible character into this file.
export const BYTE_ORDER_MARK = String.fromCharCode(0xfeff)

/** Whether a path under a package's `src` is code that ships: a `.ts` or `.tsx`, not a test or a declaration. */
export function isShippedSource(path) {
  return SOURCE_EXTENSION.test(path) && !NOT_SHIPPED.some((part) => path.includes(part))
}

/** The ES module and the CommonJS file that an unbundled build makes of a source file, under `dist`. */
export function listBuiltFiles(path) {
  const stem = path.replace(SOURCE_EXTENSION, '')
  return [`dist/${stem}.mjs`, `dist/${stem}.cjs`]
}

// The index just past the whitespace and comments that start at `index`.
function skipTrivia(source, index) {
  let at = index
  for (;;) {
    while (at < source.length && /\s/.test(source[at])) at += 1
    if (source.startsWith('//', at)) {
      const end = source.indexOf('\n', at)
      at = end === -1 ? source.length : end
    } else if (source.startsWith('/*', at)) {
      const end = source.indexOf('*/', at + 2)
      at = end === -1 ? source.length : end + 2
    } else {
      return at
    }
  }
}

/**
 * The directives of a module: the string statements at its top, before anything else (its directive
 * prologue), with comments and whitespace allowed between them. A string followed by more of an
 * expression (`'use client'.length`) is not a statement of its own, and ends the prologue.
 */
export function readDirectives(source) {
  const directives = []
  let at = skipTrivia(source, source.startsWith(BYTE_ORDER_MARK) ? 1 : 0)
  for (;;) {
    const quote = source[at]
    if (quote !== "'" && quote !== '"') return directives
    const close = source.indexOf(quote, at + 1)
    if (close === -1) return directives
    let next = close + 1
    while (source[next] === ' ' || source[next] === '\t') next += 1
    if (next < source.length && !';\r\n'.includes(source[next])) return directives
    directives.push(source.slice(at + 1, close))
    at = skipTrivia(source, source[next] === ';' ? next + 1 : next)
  }
}

/**
 * Each built file that has lost the `'use client'` of its source: missing from the build, or present
 * without the directive. `sources` are the paths under `src` of the shipped source files;
 * `readSource(path)` gives the text of one, `readBuilt(path)` the text of a path under the package,
 * or `undefined` when there is no such file. `checked` counts the client source files.
 */
export function findLostDirectives(sources, readSource, readBuilt) {
  const clientSources = sources.filter((path) =>
    readDirectives(readSource(path)).includes('use client')
  )
  const lost = clientSources.flatMap((path) =>
    listBuiltFiles(path).flatMap((built) => {
      const text = readBuilt(built)
      if (text === undefined) return [`${built} (missing)`]
      return readDirectives(text).includes('use client') ? [] : [`${built} (no directive)`]
    })
  )
  return { checked: clientSources.length, lost }
}

/**
 * Each built file of the client source `path` that does not declare its function `name` itself: missing,
 * or one that only re-exports it from code with no directive. What calls the function from that code gets
 * the function and no client reference, so a server renders it and no browser runs it.
 */
export function findMovedFunctions(path, name, readBuilt) {
  const declaration = new RegExp(`\\bfunction ${name}\\s*\\(`)
  return listBuiltFiles(path).filter((built) => !declaration.test(readBuilt(built) ?? ''))
}
