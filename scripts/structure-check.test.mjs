import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  LAYOUT_PACKAGES,
  LINE_LIMIT,
  findFolderCycles,
  findFolderProblems,
  findLengthProblems,
  findOwnIndexImports,
  findStalePaths,
  findStructureProblems,
  readNamedPaths,
  readRelativeImports,
} from './structure-check.mjs'

const src = (path) => `packages/core/src/${path}`
const file = (path, text = '') => ({ path: src(path), text })
const lines = (count) => 'x\n'.repeat(count)

describe('the layout', () => {
  it('covers the packages with a source folder to organise, and limits a file to 500 lines', () => {
    assert.deepEqual(LAYOUT_PACKAGES, ['core', 'react', 'react-native', 'vue'])
    assert.equal(LINE_LIMIT, 500)
  })
})

describe('readRelativeImports', () => {
  it('reads static, side-effect, dynamic and re-export specifiers, and only the relative ones', () => {
    const text = [
      "import a from './a'",
      'import type { B } from "../b/c"',
      "import './effect'",
      "const d = await import('./d')",
      "export * from '.'",
      "export { e } from '..'",
      "import react from 'react'",
    ].join('\n')
    assert.deepEqual(readRelativeImports(text), ['./a', '../b/c', './effect', './d', '.', '..'])
  })
})

describe('findLengthProblems', () => {
  it('passes a source file at the limit, and ignores tests, specs, benches and declarations', () => {
    const files = [
      file('a.ts', lines(500)),
      file('a.test.ts', lines(900)),
      file('a.spec.tsx', lines(900)),
      file('a.bench.ts', lines(900)),
      file('a.d.ts', lines(900)),
      file('a.md', lines(900)),
      { path: 'packages/css/src/big.ts', text: lines(900) },
    ]
    assert.deepEqual(findLengthProblems(files, {}), [])
  })

  it('counts a last line that has no newline, and an empty file as no line', () => {
    assert.deepEqual(findLengthProblems([file('a.ts', `${lines(500)}last`)], {}), [
      `${src('a.ts')} has 501 lines, over the limit of 500`,
    ])
    assert.deepEqual(findLengthProblems([file('empty.ts', '')], {}), [])
  })

  it('fails a file over the limit that the baseline does not list', () => {
    assert.deepEqual(findLengthProblems([file('big.tsx', lines(501))], {}), [
      `${src('big.tsx')} has 501 lines, over the limit of 500`,
    ])
  })

  it('lets a file of the baseline stay or shrink, and fails when it grows', () => {
    const baseline = { [src('big.ts')]: 700 }
    assert.deepEqual(findLengthProblems([file('big.ts', lines(700))], baseline), [])
    assert.deepEqual(findLengthProblems([file('big.ts', lines(600))], baseline), [])
    assert.deepEqual(findLengthProblems([file('big.ts', lines(701))], baseline), [
      `${src('big.ts')} grew from 700 to 701 lines; the baseline allows no growth`,
    ])
  })

  it('fails an entry of the baseline whose file is under the limit, or is not a source file', () => {
    const baseline = { [src('small.ts')]: 700, [src('gone.ts')]: 900 }
    assert.deepEqual(findLengthProblems([file('small.ts', lines(500))], baseline), [
      `${src('small.ts')} is down to 500 lines, under the limit: remove its baseline entry`,
      `The baseline names ${src('gone.ts')}, which is not a source file: remove its entry`,
    ])
  })
})

describe('findFolderProblems', () => {
  it('passes the root of src with no index.ts or README.md, and a folder that has both', () => {
    const files = [
      file('a.ts'),
      file('engine/index.ts'),
      file('engine/README.md'),
      file('engine/x.ts'),
    ]
    assert.deepEqual(findFolderProblems(files), [])
  })

  it('fails a folder without an index.ts and one without a README.md, at any depth', () => {
    const files = [
      file('engine/index.ts'),
      file('engine/deep/README.md'),
      file('engine/deep/x.ts'),
      file('style/x.ts'),
    ]
    assert.deepEqual(findFolderProblems(files), [
      `${src('engine')} has no README.md`,
      `${src('engine/deep')} has no index.ts`,
      `${src('style')} has no index.ts`,
      `${src('style')} has no README.md`,
    ])
  })
})

describe('findOwnIndexImports', () => {
  const folder = [file('engine/index.ts'), file('engine/README.md'), file('style/index.ts')]

  it('fails a file that imports the index of its own folder, by any specifier', () => {
    for (const specifier of ['./index', '.', './', '../engine', '../engine/index']) {
      const files = [...folder, file('engine/a.ts', `import { x } from '${specifier}'`)]
      assert.deepEqual(findOwnIndexImports(files), [
        `${src('engine/a.ts')} imports its own folder's index.ts through '${specifier}'`,
      ])
    }
  })

  it('reads an index.tsx too', () => {
    const files = [file('ui/index.tsx'), file('ui/a.tsx', "export * from './index'")]
    assert.equal(findOwnIndexImports(files).length, 1)
  })

  it('passes a neighbour, the index of another folder, a package and an unresolved path', () => {
    const files = [
      ...folder,
      file('engine/b.ts'),
      file(
        'engine/a.ts',
        ["import './b'", "import '../style'", "import 'react'", "import './missing'"].join('\n')
      ),
    ]
    assert.deepEqual(findOwnIndexImports(files), [])
  })

  it('exempts the root of src, and the index.* files of a folder with their tests', () => {
    const files = [
      file('index.ts'),
      file('index.test.ts', "import * as core from './index'"),
      ...folder,
      file('engine/index.test.ts', "import * as engine from './index'"),
      file('engine/index.ts', "export * from './index'"),
    ]
    assert.deepEqual(findOwnIndexImports(files), [])
  })

  it('does not read a file that is not code', () => {
    assert.deepEqual(findOwnIndexImports([...folder, file('engine/a.md', "from './index'")]), [])
  })
})

describe('findFolderCycles', () => {
  const two = [file('a/index.ts'), file('b/index.ts')]

  it('passes folders that import one way, the root, and imports inside a folder', () => {
    const files = [
      ...two,
      file('a/x.ts', "import '../b'"),
      file('a/y.ts', "import './x'"),
      file('b/x.ts', "import '../types'"),
      file('types.ts', "import './a'"),
    ]
    assert.deepEqual(findFolderCycles(files), [])
  })

  it('fails two folders that import one another', () => {
    const files = [...two, file('a/x.ts', "import '../b'"), file('b/x.ts', "import '../a'")]
    assert.deepEqual(findFolderCycles(files), [
      'The folders core/a, core/b import one another in a cycle',
    ])
  })

  it('fails a longer cycle once, and not the folder that only leads into it', () => {
    const files = [
      file('a/index.ts', "import '../b'"),
      file('b/index.ts', "import '../c'"),
      file('c/index.ts', "import '../a'"),
      file('d/index.ts', "import '../a'"),
    ]
    assert.deepEqual(findFolderCycles(files), [
      'The folders core/a, core/b, core/c import one another in a cycle',
    ])
  })

  it('does not count a test, which imports across folders freely', () => {
    const files = [...two, file('a/x.ts', "import '../b'"), file('b/x.test.ts', "import '../a'")]
    assert.deepEqual(findFolderCycles(files), [])
  })

  it('does not count two packages that share a folder name', () => {
    const files = [
      { path: 'packages/react/src/a/x.ts', text: "import '../b'" },
      { path: 'packages/react/src/b/x.ts', text: '' },
      { path: 'packages/vue/src/b/x.ts', text: "import '../a'" },
      { path: 'packages/vue/src/a/x.ts', text: '' },
    ]
    assert.deepEqual(findFolderCycles(files), [])
  })
})

describe('readNamedPaths', () => {
  it('reads the paths of the repository named in code spans, without a heading', () => {
    const text =
      'See `packages/core/src/cache.ts`, `docs/react.md#configure`, `scripts/a.mjs` and `.github/workflows/ci.yml`.'
    assert.deepEqual(readNamedPaths(text), [
      'packages/core/src/cache.ts',
      'docs/react.md',
      'scripts/a.mjs',
      '.github/workflows/ci.yml',
    ])
  })

  it('leaves out a bare file name, a pattern, a path of another root, a name with no extension and plain text', () => {
    const text = [
      '`cache.ts`',
      '`packages/*/src/index.ts`',
      '`packages/{core,react}/src/a.ts`',
      '`src/index.ts`',
      '`packages/core`',
      'packages/core/src/cache.ts',
    ].join(' ')
    assert.deepEqual(readNamedPaths(text), [])
  })
})

describe('findStalePaths', () => {
  it('names each page and path that does not exist, and passes the ones that do', () => {
    const pages = [
      { path: 'docs/a.md', text: 'Both `docs/b.md` and `packages/core/src/old.ts`.' },
      { path: 'packages/core/src/a.md', text: 'The `scripts/gone.mjs` file.' },
    ]
    const exists = (path) => path === 'docs/b.md'
    assert.deepEqual(findStalePaths(pages, exists), [
      'docs/a.md names packages/core/src/old.ts, which does not exist',
      'packages/core/src/a.md names scripts/gone.mjs, which does not exist',
    ])
  })
})

describe('findStructureProblems', () => {
  it('passes a tree that keeps every rule', () => {
    const input = {
      files: [file('index.ts'), file('a/index.ts'), file('a/README.md'), file('a/x.ts')],
      baseline: {},
      pages: [{ path: 'docs/a.md', text: 'See `docs/a.md`.' }],
      exists: () => true,
    }
    assert.deepEqual(findStructureProblems(input), [])
  })

  it('gathers the problems of every rule', () => {
    const input = {
      files: [
        file('big.ts', lines(501)),
        file('a/x.ts', "import './index'"),
        file('a/index.ts'),
        file('b/x.ts', "import '../c'"),
        file('b/index.ts'),
        file('b/README.md'),
        file('c/x.ts', "import '../b'"),
        file('c/index.ts'),
        file('c/README.md'),
      ],
      baseline: {},
      pages: [{ path: 'docs/a.md', text: '`docs/none.md`' }],
      exists: () => false,
    }
    assert.equal(findStructureProblems(input).length, 5)
  })
})
