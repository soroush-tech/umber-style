import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeCode, readBlocks } from './examples'
import { readExportNames, readReexports, readTargets } from './exports'
import { apis, pages, reexports } from './index'

// The files that say what an entry exports: where it has a `types` condition, that file is what the
// compiler reads in place of the `default` one beside it.
const readPublicTargets = (entry: unknown): string[] => {
  if (typeof entry === 'string') return [entry]
  const { default: fallback, ...others } = entry as Record<string, unknown>
  const values = 'types' in others || fallback === undefined ? others : { ...others, fallback }
  return [...new Set(Object.values(values).flatMap(readPublicTargets))]
}

// The entry that packages of the family share: it is not for apps, so it has no reference pages.
const INTERNAL = './internal'

const root = join(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')
const readSource = (path: string) => (existsSync(join(root, path)) ? read(path) : undefined)
const list = (path: string) =>
  existsSync(join(root, path))
    ? (readdirSync(join(root, path), { recursive: true }) as string[]).map((file) =>
        `${path}/${file}`.replaceAll('\\', '/')
      )
    : []
const manifest = (folder: string) => JSON.parse(read(`packages/${folder}/package.json`))

const folders = readdirSync(join(root, 'packages'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((folder) => existsSync(join(root, `packages/${folder}/package.json`)))
const publishable = folders.filter((folder) => manifest(folder).private !== true)
const folderOf = (name: string) => name.replace('@umber-style/', '')
const documented = [...new Set(pages.map((page) => folderOf(page.package)))]
const reexporting = [...new Set(reexports.map((record) => folderOf(record.package)))]
const sources = folders.flatMap((folder) => [
  ...list(`packages/${folder}/src`),
  ...list(`packages/${folder}/readme-examples`),
])

describe('the registry', () => {
  it('has the reference of each publishable package, in pages or in re-exports', () => {
    expect([...documented, ...reexporting].sort()).toEqual(publishable.sort())
  })

  it('has the two files of each page, and no reference page on disk is left out', () => {
    const listed = pages.flatMap((page) => [page.docs, page.demo])
    const onDisk = sources.filter((file) => /\.(docs\.md|demo\.mdx)$/.test(file))
    expect(onDisk.sort()).toEqual(listed.sort())
  })

  it('has one route for each page, and each public API once', () => {
    const routes = pages.map((page) => page.route)
    expect(new Set(routes).size).toBe(routes.length)
    const keys = apis.map((api) => `${api.package} ${api.entry} ${api.name}`)
    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([])
  })

  it.each(documented)('has every export of each entry of %s, and no other name', (folder) => {
    const entries = Object.entries(manifest(folder).exports).filter(([entry]) => entry !== INTERNAL)
    const exported = entries.flatMap(([entry, value]) => {
      const names = readPublicTargets(value).flatMap((target) =>
        readExportNames(`packages/${folder}/${target.slice(2)}`, readSource)
      )
      return [...new Set(names)].map((name) => `${entry} ${name}`)
    })
    const registered = apis
      .filter((api) => api.package === `@umber-style/${folder}`)
      .map((api) => `${api.entry} ${api.name}`)
    expect(registered.sort()).toEqual(exported.sort())
  })
})

// The package and the entry of an import path.
const split = (path: string) => {
  const parts = path.split('/')
  const length = path.startsWith('@') ? 2 : 1
  return {
    name: parts.slice(0, length).join('/'),
    entry: ['.', ...parts.slice(length)].join('/'),
  }
}
const findRecord = (path: string) => {
  const { name, entry } = split(path)
  return reexports.find((record) => record.package === name && record.entry === entry)
}

/** The files of an entry of a package, under any condition; a `*` of its `exports` filled in. */
const readFiles = (folder: string, entry: string): string[] => {
  const exported: Record<string, unknown> = manifest(folder).exports
  const [key, value] =
    Object.entries(exported).find(([key]) =>
      new RegExp(`^${key.replace('*', '[^/]+')}$`).test(entry)
    ) ?? []
  const filled = key?.includes('*') ? entry.slice(key.indexOf('*')) : ''
  return readTargets(value).map(
    (target) => `packages/${folder}/${target.slice(2).replace('*', filled)}`
  )
}

/** The names of an import path: those of its pages, or those of what it exports again. */
const namesOf = (path: string): string[] => {
  const record = findRecord(path)
  if (!record) {
    const { name, entry } = split(path)
    return apis.filter((api) => api.package === name && api.entry === entry).map((api) => api.name)
  }
  return readFiles(folderOf(record.package), record.entry).flatMap((file) =>
    (readReexports(read(file)) ?? []).flatMap(({ from, names }) =>
      names === '*' ? namesOf(from) : names
    )
  )
}

describe('the packages that only export others again', () => {
  it.each(reexporting)('%s has one record for each entry, and no page', (folder) => {
    const entries = Object.entries(manifest(folder).exports).flatMap(([entry, value]) =>
      entry.includes('*')
        ? readTargets(value).flatMap((target) => {
            const [before, after] = target.slice(2).split('*') as [string, string]
            return list(`packages/${folder}/${before.slice(0, -1)}`)
              .filter((file) => file.endsWith(after) && !/\.(test|d)\./.test(file))
              .map((file) =>
                entry.replace('*', file.slice(file.lastIndexOf('/') + 1, -after.length))
              )
          })
        : [entry]
    )
    const recorded = reexports
      .filter((record) => folderOf(record.package) === folder)
      .map((record) => record.entry)
    expect(recorded.sort()).toEqual([...new Set(entries)].sort())
    expect(documented).not.toContain(folder)
  })

  it.each(reexports)('$package $entry is only its targets, which are documented', (record) => {
    const statements = readFiles(folderOf(record.package), record.entry).map((file) =>
      readReexports(read(file))
    )
    expect(statements).not.toContain(undefined)
    const all = statements.flatMap((each) => each!)
    expect([...new Set(all.map(({ from }) => from))].sort()).toEqual([...record.of].sort())
    for (const { from, names } of all) {
      const known = namesOf(from)
      expect(known).not.toEqual([])
      if (names !== '*') expect(known).toEqual(expect.arrayContaining(names))
    }
  })
})

describe('the reference pages', () => {
  it.each(pages)('$docs has a title, an intro, the API, examples and limits last', (page) => {
    const text = read(page.docs).replace(/^```[\s\S]*?^```/gm, '')
    expect(text).toMatch(/^# .+\r?\n\r?\n[^#]/)
    const headings = [...text.matchAll(/^## (.+?)\r?$/gm)].map(([, heading]) => heading)
    expect(headings).toEqual(
      headings.includes('Limits') ? ['API', 'Examples', 'Limits'] : ['API', 'Examples']
    )
  })

  it.each(pages)('$docs names each API of its page', (page) => {
    const words = new Set(read(page.docs).match(/\w+/g))
    const missing = Object.values(page.exports)
      .flat()
      .filter((name) => !words.has(name))
    expect(missing).toEqual([])
  })

  it.each(pages)('$demo has the title of its reference, and a live demo if it can', (page) => {
    const demo = read(page.demo)
    expect(demo.split('\n')[0]).toBe(read(page.docs).split('\n')[0])
    expect(readBlocks(demo).some((block) => block.isLive)).toBe(page.isLive)
  })

  it.each(pages)('$docs names no test file and has no link to itself', (page) => {
    const text = read(page.docs)
    expect(text).not.toMatch(/\.(test|spec)\.tsx?\b/)
    expect(text).not.toMatch(new RegExp(`\\]\\((\\./)?${page.name}\\.docs\\.md`))
  })

  // A live demo is run by the tests of its package. Every other example is copied from a test.
  const tests = sources
    .filter((file) => /\.test\.tsx?$|readme-examples\/.*\.tsx?$/.test(file))
    .map((file) => normalizeCode(read(file)))

  // The guides that say their examples are checked here.
  const guides = ['docs/motion.md']

  it.each([...guides, ...pages.flatMap((page) => [page.docs, page.demo])])(
    'every example of %s is in a test',
    (file) => {
      const unverified = readBlocks(read(file))
        .filter((block) => ['ts', 'tsx'].includes(block.language) && !block.isLive)
        .filter((block) => !tests.some((test) => test.includes(normalizeCode(block.code))))
      expect(unverified.map((block) => block.code)).toEqual([])
    }
  )
})
