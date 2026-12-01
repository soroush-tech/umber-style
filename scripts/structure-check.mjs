// The pure part of scripts/check-structure.mjs: the rules of the source layout (packages/packages.md,
// "Source layout") as lines of text. Paths and text in, problems out: the CLI reads the files.
import { posix } from 'node:path'

export const LINE_LIMIT = 500

/** The packages whose `src` the layout rules cover. */
export const LAYOUT_PACKAGES = ['core', 'react', 'react-native', 'vue']

const SRC_PATH = new RegExp(`^packages/(${LAYOUT_PACKAGES.join('|')})/src/(.+)$`)
const CODE_FILE = /\.tsx?$/
const NOT_SOURCE = /\.(test|spec|bench)\.tsx?$|\.d\.ts$/
const INDEX_FILE = /^index\.tsx?$/
const RELATIVE_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}(?:\/[^'"]*)?)\1/g
const NAMED_PATH = /`([^`\s]+)`/g
const NAMED_EXTENSION = /\.(?:tsx?|mjs|cjs|jsx?|json|md|ya?ml|css|html)$/
const NOT_A_PATH = /[*{}<>$:()=]/
const ANCHORS = ['packages/', 'docs/', 'scripts/', 'bench/', 'e2e/', 'fixtures/', '.github/']

/** `{ pkg, rel }` for a file under `src` of a package the rules cover, `null` for any other path. */
function splitSourcePath(path) {
  const match = SRC_PATH.exec(path)
  return match === null ? null : { pkg: match[1], rel: match[2] }
}

/** Whether a path is under a folder of `src`, and not at the root of `src`. */
function isInFolder(path) {
  const split = splitSourcePath(path)
  return split !== null && split.rel.includes('/')
}

/** The folder of a file under a folder of `src`, as `pkg/dir` (`core/engine`). */
function folderOf(path) {
  const { pkg, rel } = splitSourcePath(path)
  return `${pkg}/${posix.dirname(rel)}`
}

/** A source file of the rules: code under a covered `src` that is not a test, spec, bench or declaration. */
function isSourceFile(path) {
  return splitSourcePath(path) !== null && CODE_FILE.test(path) && !NOT_SOURCE.test(path)
}

/** The number of lines of a text: the newlines it holds, plus a last line that has none. */
function countLines(text) {
  if (text === '') return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}

/** The relative specifiers of the static and dynamic imports and re-exports of a source text. */
export function readRelativeImports(text) {
  return [...text.matchAll(RELATIVE_IMPORT)].map((match) => match[2])
}

/** The file a relative specifier of `from` names, among `known` paths, or `null` when it names none. */
function resolveImport(from, specifier, known) {
  const target = posix.join(posix.dirname(from), specifier).replace(/\/$/, '')
  const candidates = [
    target,
    `${target}.ts`,
    `${target}.tsx`,
    `${target}/index.ts`,
    `${target}/index.tsx`,
  ]
  return candidates.find((candidate) => known.has(candidate)) ?? null
}

/**
 * The length rule. `files` are `{ path, text }`. A source file over the limit is a problem unless the
 * baseline lists it, and then it may not grow; an entry of the baseline whose file is under the limit,
 * or is not a source file, is a problem too, so the list only shrinks.
 */
export function findLengthProblems(files, baseline) {
  const lengths = new Map(
    files.filter(({ path }) => isSourceFile(path)).map(({ path, text }) => [path, countLines(text)])
  )
  const problems = []
  for (const [path, lines] of lengths) {
    const allowed = baseline[path]
    if (allowed === undefined && lines > LINE_LIMIT) {
      problems.push(`${path} has ${lines} lines, over the limit of ${LINE_LIMIT}`)
    } else if (allowed !== undefined && lines > allowed) {
      problems.push(`${path} grew from ${allowed} to ${lines} lines; the baseline allows no growth`)
    } else if (allowed !== undefined && lines <= LINE_LIMIT) {
      problems.push(`${path} is down to ${lines} lines, under the limit: remove its baseline entry`)
    }
  }
  for (const path of Object.keys(baseline)) {
    if (!lengths.has(path)) {
      problems.push(`The baseline names ${path}, which is not a source file: remove its entry`)
    }
  }
  return problems
}

/**
 * The folder rule: every folder under `src`, at any depth, has an `index.ts` and a `README.md`.
 * The root of `src` is exempt: it holds the entries.
 */
export function findFolderProblems(files) {
  const known = new Set(files.map(({ path }) => path))
  const folders = new Set()
  for (const { path } of files.filter((file) => isInFolder(file.path))) {
    const parts = path.split('/')
    for (let depth = 4; depth < parts.length; depth += 1) {
      folders.add(parts.slice(0, depth).join('/'))
    }
  }
  const problems = []
  for (const folder of [...folders].sort()) {
    if (!known.has(`${folder}/index.ts`)) problems.push(`${folder} has no index.ts`)
    if (!known.has(`${folder}/README.md`)) problems.push(`${folder} has no README.md`)
  }
  return problems
}

/**
 * The first import rule: inside a folder a file imports its neighbours directly, never the folder's own
 * `index.ts`. The files named `index.*` of a folder are exempt (the index, and the test that reads it),
 * and so is the root of `src`, whose `index.ts` is the entry of the package that its tests import.
 */
export function findOwnIndexImports(files) {
  const known = new Set(files.map(({ path }) => path))
  const problems = []
  for (const { path, text } of files.filter(
    (file) => isInFolder(file.path) && CODE_FILE.test(file.path)
  )) {
    if (posix.basename(path).startsWith('index.')) continue
    for (const specifier of readRelativeImports(text)) {
      const target = resolveImport(path, specifier, known)
      if (
        target !== null &&
        posix.dirname(target) === posix.dirname(path) &&
        INDEX_FILE.test(posix.basename(target))
      ) {
        problems.push(`${path} imports its own folder's index.ts through '${specifier}'`)
      }
    }
  }
  return problems
}

/** The folders that hold source files, each with the other folders its source files import. */
function readFolderGraph(files) {
  const known = new Set(files.map(({ path }) => path))
  const graph = new Map()
  for (const { path, text } of files.filter(
    (file) => isInFolder(file.path) && isSourceFile(file.path)
  )) {
    const folder = folderOf(path)
    const edges = graph.get(folder) ?? new Set()
    graph.set(folder, edges)
    for (const specifier of readRelativeImports(text)) {
      const target = resolveImport(path, specifier, known)
      if (
        target !== null &&
        isInFolder(target) &&
        isSourceFile(target) &&
        folderOf(target) !== folder
      ) {
        edges.add(folderOf(target))
      }
    }
  }
  return graph
}

/** The groups of two or more folders that reach one another, found with Tarjan's algorithm. */
function findCycles(graph) {
  const order = new Map()
  const low = new Map()
  const stack = []
  const cycles = []
  const visit = (node) => {
    order.set(node, order.size)
    low.set(node, order.get(node))
    stack.push(node)
    for (const next of graph.get(node)) {
      if (!order.has(next)) visit(next)
      if (stack.includes(next)) low.set(node, Math.min(low.get(node), low.get(next)))
    }
    if (low.get(node) !== order.get(node)) return
    const group = stack.splice(stack.indexOf(node))
    if (group.length > 1) cycles.push(group.sort())
  }
  for (const node of graph.keys()) if (!order.has(node)) visit(node)
  return cycles
}

/** The second import rule: no import cycle between folders, counting the source files and not the tests. */
export function findFolderCycles(files) {
  return findCycles(readFolderGraph(files)).map(
    (group) => `The folders ${group.join(', ')} import one another in a cycle`
  )
}

/**
 * The paths a page names in a code span that start at a folder of the repository (`packages/...`,
 * `docs/...`) and end in a file extension; a `#heading` after one is dropped.
 */
export function readNamedPaths(text) {
  return [...text.matchAll(NAMED_PATH)]
    .map((match) => match[1].split('#')[0])
    .filter((path) => NAMED_EXTENSION.test(path) && !NOT_A_PATH.test(path))
    .filter((path) => ANCHORS.some((anchor) => path.startsWith(anchor)))
}

/** One line for each path a page names that `exists` does not find. `pages` are `{ path, text }`. */
export function findStalePaths(pages, exists) {
  return pages.flatMap(({ path, text }) =>
    readNamedPaths(text)
      .filter((named) => !exists(named))
      .map((named) => `${path} names ${named}, which does not exist`)
  )
}

/** Every problem of the layout, one line each; empty when there is none. */
export function findStructureProblems({ files, baseline, pages, exists }) {
  return [
    ...findLengthProblems(files, baseline),
    ...findOwnIndexImports(files),
    ...findFolderCycles(files),
    ...findFolderProblems(files),
    ...findStalePaths(pages, exists),
  ]
}
