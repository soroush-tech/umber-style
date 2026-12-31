import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeCode, readBlocks } from './examples'
import { readExportNames, readTargets } from './exports'
import { apis, pages } from './index'

// The publishable packages that have no reference pages yet. A package leaves this list in the
// commit that adds its pages to the registry.
const PENDING = [
  'eslint-plugin',
  'react-hybrid',
  'react-hybrid-umber',
  'react-native',
  'react-native-umber',
  'react-umber',
  'styled',
  'turbopack-next',
  'umber-style',
  'vite-react',
  'vite-vue',
  'vue',
  'vue-umber',
]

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
const documented = [...new Set(pages.map((page) => page.package.replace('@umber-style/', '')))]
const sources = folders.flatMap((folder) => [
  ...list(`packages/${folder}/src`),
  ...list(`packages/${folder}/readme-examples`),
])

describe('the registry', () => {
  it('lists each publishable package as documented or as not done yet', () => {
    expect([...documented, ...PENDING].sort()).toEqual(publishable.sort())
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
      const names = readTargets(value).flatMap((target) =>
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
