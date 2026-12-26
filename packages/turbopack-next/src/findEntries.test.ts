import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { findEntries } from './findEntries'

let root: string

/** Writes empty files at `names` in the project. */
function write(...names: string[]): void {
  for (const name of names) {
    const file = path.join(root, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, '')
  }
}

/** The entries of the project, by their paths from its root, each with those of its parents. */
function find(extensions?: readonly string[]): Record<string, string[]> {
  const show = (file: string) => path.relative(root, file).replaceAll('\\', '/')
  return Object.fromEntries(
    findEntries(root, extensions).map(({ file, parents }) => [show(file), parents.map(show).sort()])
  )
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'umber-entries-'))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('findEntries', () => {
  it('gives each file that Next.js loads by itself with the layouts and templates around it', () => {
    write(
      'app/layout.tsx',
      'app/page.tsx',
      'app/Button.tsx',
      'app/page.module.css',
      'app/pageList.ts',
      'app/(main)/layout.js',
      'app/(main)/template.jsx',
      'app/(main)/blog/[id]/page.ts',
      'app/other/loading.tsx'
    )
    const above = ['app/layout.tsx']
    const inGroup = [...above, 'app/(main)/layout.js', 'app/(main)/template.jsx'].sort()
    expect(find()).toEqual({
      'app/layout.tsx': above,
      'app/page.tsx': above,
      'app/(main)/layout.js': inGroup,
      'app/(main)/template.jsx': inGroup,
      'app/(main)/blog/[id]/page.ts': inGroup,
      'app/other/loading.tsx': above,
    })
  })

  it('reads src/app when the project has no app folder, and only app when it has both', () => {
    write('src/app/page.tsx')
    expect(find()).toEqual({ 'src/app/page.tsx': [] })
    write('app/page.tsx')
    expect(find()).toEqual({ 'app/page.tsx': [] })
  })

  it('takes the page extensions of the config, also those with a dot', () => {
    write('app/layout.tsx', 'app/page.full.tsx', 'app/other/page.ppr.tsx', 'app/last/page.mdx')
    expect(Object.keys(find(['full.tsx', 'tsx'])).sort()).toEqual([
      'app/layout.tsx',
      'app/page.full.tsx',
    ])
    expect(Object.keys(find(['mdx']))).toEqual(['app/last/page.mdx'])
  })

  it('gives nothing for a project with no app folder', () => {
    write('pages/index.tsx')
    expect(find()).toEqual({})
  })
})
