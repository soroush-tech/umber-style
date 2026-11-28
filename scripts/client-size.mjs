// The pure part of the client-size check of scripts/smoke-packed.mjs (#102): the bytes of a built ES
// module and of every file of its package it imports, before minification. Paths and a reader in, a
// count out: the smoke test reads the files.

import { dirname, join } from 'node:path'

const FROM = ' from '
const BARE_IMPORT = 'import '
const QUOTES = new Set(['"', "'"])

/** The specifier quoted at `start` of `line`, when it is relative (`./x.mjs`); else undefined. */
function readRelativeSpecifier(line, start) {
  const quote = line[start]
  if (!QUOTES.has(quote) || line[start + 1] !== '.') return undefined
  return line.slice(start + 1, line.indexOf(quote, start + 1))
}

/** The relative specifiers (`./x.mjs`) that the lines of `source` import or re-export from. */
export function readRelativeImports(source) {
  return source.split('\n').flatMap((line) => {
    const at = line.indexOf(FROM)
    let start = -1
    if (at !== -1) start = at + FROM.length
    else if (line.startsWith(BARE_IMPORT)) start = BARE_IMPORT.length
    const specifier = start === -1 ? undefined : readRelativeSpecifier(line, start)
    return specifier === undefined ? [] : [specifier]
  })
}

/**
 * The bytes of `entry` and of every file it reaches through relative imports, each file counted
 * once, as `{ bytes, files }`. `read` returns the text of a path.
 */
export function measureReachable(entry, read) {
  const seen = new Set()
  let bytes = 0
  const pending = [entry]
  while (pending.length > 0) {
    const file = pending.pop()
    if (seen.has(file)) continue
    seen.add(file)
    const source = read(file)
    bytes += Buffer.byteLength(source)
    for (const specifier of readRelativeImports(source))
      pending.push(join(dirname(file), specifier))
  }
  return { bytes, files: seen.size }
}
