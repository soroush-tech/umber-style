// The names an entry of a package exports, read from its source text: values and types, which no
// import at run time would give. See exports.md.

/** `export { a, type b as c }`, with or without `type` and `from`. */
const LIST = /^export\s+(?:type\s+)?\{([^}]*)\}/gm
const DECLARATION =
  /^export\s+(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:function\*?|const|let|class|interface|type|enum)\s+(\w+)/gm
/** `export const { a, b: c } = ...`, the names of an object that is taken apart. */
const DESTRUCTURED = /^export\s+(?:const|let|var)\s*\{([^}]*)\}/gm
const STAR = /^export\s+(?:type\s+)?\*\s+from\s+'([^']+)'/gm
/** What a relative path of an `export * from` may stand for, in the order they are looked for. */
const SOURCE_ENDINGS = ['.ts', '.tsx', '/index.ts', '/index.tsx']
/** `export default`, which adds no name: it has to give one that is exported by name too. */
const DEFAULT = /^export\s+default\s+(?:(?:async\s+)?(?:function\*?|class)\s+)?(\w*).*/gm
/** A form of `export` that is none of those above. */
const OTHER = /^export\s+(?:=|\*\s+as\b|namespace\b|(?:const|let|var)\s*\[).*/m

/** `source` with no comment: a block that starts a line, and what follows `//`. */
function dropComments(source: string): string {
  let isInBlock = false
  const kept: string[] = []
  for (const line of source.split('\n')) {
    isInBlock ||= line.trimStart().startsWith('/*')
    const end = isInBlock ? line.indexOf('*/') : -2
    if (end === -1) continue
    isInBlock = false
    kept.push(line.slice(end + 2).split('//', 1)[0]!)
  }
  return kept.join('\n')
}

/**
 * The exported names of `file`, in order, each once. `read(path)` is the text of a file, or
 * undefined where there is none. A `export * from` of a relative file or folder is followed; a form
 * this cannot read throws, so that no name goes missing unseen.
 */
export function readExportNames(
  file: string,
  read: (path: string) => string | undefined
): string[] {
  const source = read(file)
  if (source === undefined) throw new Error(`${file}: no such file`)
  const text = dropComments(source)
  const other = OTHER.exec(text)
  if (other) throw new Error(`${file}: cannot read "${other[0]}"`)
  const names = [...text.matchAll(LIST)].flatMap(([, list]) =>
    list!
      .split(',')
      .map((item) => item.trim().replace(/^type\s+/, ''))
      .filter(Boolean)
      .map((item) => item.split(' as ').at(-1)!)
  )
  names.push(...[...text.matchAll(DECLARATION)].map(([, name]) => name!))
  for (const [, members] of text.matchAll(DESTRUCTURED)) {
    const bound = members!
      .split(',')
      .map((member) => member.split(':').at(-1)!.split('=')[0]!.trim())
    names.push(...bound.filter(Boolean))
  }
  for (const [, specifier] of text.matchAll(STAR)) {
    if (!specifier!.startsWith('./')) throw new Error(`${file}: cannot follow "${specifier}"`)
    const base = `${file.slice(0, file.lastIndexOf('/'))}/${specifier!.slice(2)}`
    const target = SOURCE_ENDINGS.map((ending) => `${base}${ending}`).find(
      (path) => read(path) !== undefined
    )
    if (!target) throw new Error(`${file}: cannot follow "${specifier}"`)
    names.push(...readExportNames(target, read))
  }
  for (const [line, name] of text.matchAll(DEFAULT)) {
    if (!names.includes(name!)) throw new Error(`${file}: cannot read "${line}"`)
  }
  return [...new Set(names)]
}

/** The source files an entry of the `exports` of a `package.json` leads to, under any condition. */
export function readTargets(entry: unknown): string[] {
  if (typeof entry === 'string') return [entry]
  return [...new Set(Object.values(entry as Record<string, unknown>).flatMap(readTargets))]
}

/** A statement `export ... from`: the path, and the names it takes from it, `*` for all. */
export interface Reexport {
  from: string
  names: '*' | string[]
}

/** `export * from`, or `export { a, b as c } from`, either of them with `type`. */
const FROM = /^export\s+(?:type\s+)?(?:\*|\{([^}]*)\})\s+from\s+'([^']+)';?/gm

/**
 * The statements of a source that only exports other modules again, or undefined for any other source.
 * A name that is renamed is given by the one it has where it comes from.
 */
export function readReexports(source: string): Reexport[] | undefined {
  const text = dropComments(source)
  if (text.replace(FROM, '').trim() !== '') return undefined
  return [...text.matchAll(FROM)].map(([, list, from]) => ({
    from: from!,
    names:
      list === undefined
        ? '*'
        : list
            .split(',')
            .map((item) => item.trim().replace(/^type\s+/, ''))
            .filter(Boolean)
            .map((item) => item.split(' as ')[0]!),
  }))
}
