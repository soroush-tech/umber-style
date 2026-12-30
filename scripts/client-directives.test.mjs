import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  BYTE_ORDER_MARK,
  findLostDirectives,
  findMovedFunctions,
  isShippedSource,
  listBuiltFiles,
  readDirectives,
} from './client-directives.mjs'

describe('isShippedSource', () => {
  it('takes the .ts and .tsx files that ship', () => {
    assert.equal(isShippedSource('theme/ThemeProvider.tsx'), true)
    assert.equal(isShippedSource('hooks/useMediaQuery.ts'), true)
  })

  it('leaves out tests, benchmarks, declarations and other files', () => {
    assert.equal(isShippedSource('theme/ThemeProvider.test.tsx'), false)
    assert.equal(isShippedSource('style/rtl.browser.test.tsx'), false)
    assert.equal(isShippedSource('engine/cache.bench.ts'), false)
    assert.equal(isShippedSource('env.d.ts'), false)
    assert.equal(isShippedSource('theme/README.md'), false)
  })
})

describe('listBuiltFiles', () => {
  it('gives the ES module and the CommonJS file under dist, in the same folders', () => {
    assert.deepEqual(listBuiltFiles('theme/ThemeProvider.tsx'), [
      'dist/theme/ThemeProvider.mjs',
      'dist/theme/ThemeProvider.cjs',
    ])
    assert.deepEqual(listBuiltFiles('next.tsx'), ['dist/next.mjs', 'dist/next.cjs'])
  })
})

describe('readDirectives', () => {
  it('reads a directive in single or double quotes, with or without a semicolon', () => {
    assert.deepEqual(readDirectives("'use client'\n\nimport x from 'x'"), ['use client'])
    assert.deepEqual(readDirectives('"use client";\nexport {}'), ['use client'])
  })

  it('reads every directive of the prologue, past comments, whitespace and a byte order mark', () => {
    const source = `${BYTE_ORDER_MARK}// a comment\n/* another */  "use client";\n"use strict"; \t\nrequire("x")`
    assert.deepEqual(readDirectives(source), ['use client', 'use strict'])
  })

  it('stops at the first statement that is not a string', () => {
    assert.deepEqual(readDirectives("import x from 'x'\n'use client'"), [])
  })

  it('takes a string followed by more of an expression as no directive', () => {
    assert.deepEqual(readDirectives("'use client'.length"), [])
    assert.deepEqual(readDirectives("'use client' + x"), [])
  })

  it('reads a directive at the end of the file, and none from an empty or unclosed one', () => {
    assert.deepEqual(readDirectives("'use client'"), ['use client'])
    assert.deepEqual(readDirectives(''), [])
    assert.deepEqual(readDirectives("'use client"), [])
  })

  it('reads past a line comment that ends the file and a block comment that is not closed', () => {
    assert.deepEqual(readDirectives("'use client'\n// the end"), ['use client'])
    assert.deepEqual(readDirectives("/* never closed 'use client'"), [])
  })
})

describe('findLostDirectives', () => {
  const sources = {
    'theme/ThemeProvider.tsx': "'use client'\nexport const a = 1",
    'style/styled.ts': 'export const b = 2',
  }
  const readSource = (path) => sources[path]

  it('passes when each client file is built with its directive in both formats', () => {
    const built = {
      'dist/theme/ThemeProvider.mjs': '"use client";\nexport {}',
      'dist/theme/ThemeProvider.cjs': '"use client";\n"use strict";',
    }
    assert.deepEqual(
      findLostDirectives(Object.keys(sources), readSource, (path) => built[path]),
      {
        checked: 1,
        lost: [],
      }
    )
  })

  it('names a built file that is missing or has lost the directive', () => {
    const built = { 'dist/theme/ThemeProvider.mjs': 'import { a } from "./chunk.mjs"' }
    assert.deepEqual(
      findLostDirectives(Object.keys(sources), readSource, (path) => built[path]),
      {
        checked: 1,
        lost: [
          'dist/theme/ThemeProvider.mjs (no directive)',
          'dist/theme/ThemeProvider.cjs (missing)',
        ],
      }
    )
  })

  it('checks nothing in a package with no client file', () => {
    assert.deepEqual(
      findLostDirectives(['style/styled.ts'], readSource, () => undefined),
      {
        checked: 0,
        lost: [],
      }
    )
  })
})

describe('findMovedFunctions', () => {
  const find = (built) => findMovedFunctions('Starter.ts', 'Starter', (path) => built[path])
  const own = '"use client";\nfunction Starter() {\n\treturn null;\n}\nexport { Starter };\n'

  it('passes files that declare the function themselves', () => {
    assert.deepEqual(find({ 'dist/Starter.mjs': own, 'dist/Starter.cjs': own }), [])
  })

  it('names a file that only re-exports the function, and one that is missing', () => {
    const facade = '"use client";\nexport { Starter } from "./shared.mjs";\n'
    assert.deepEqual(find({ 'dist/Starter.mjs': facade }), ['dist/Starter.mjs', 'dist/Starter.cjs'])
  })

  it('does not take another function whose name starts the same', () => {
    const other = 'function StarterOfAll() {}\n'
    assert.deepEqual(find({ 'dist/Starter.mjs': other, 'dist/Starter.cjs': own }), [
      'dist/Starter.mjs',
    ])
  })
})
