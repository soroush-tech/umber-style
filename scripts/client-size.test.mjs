import assert from 'node:assert/strict'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { measureReachable, readRelativeImports } from './client-size.mjs'

describe('readRelativeImports', () => {
  it('reads the relative specifiers of imports and re-exports, in either quote', () => {
    const source = [
      'import { a } from "./a.mjs";',
      "export { b } from './b.mjs';",
      'import "./c.mjs";',
    ].join('\n')
    assert.deepEqual(readRelativeImports(source), ['./a.mjs', './b.mjs', './c.mjs'])
  })

  it('ignores a package import, a line with no import and an unquoted specifier', () => {
    const source = [
      'import { readSharedState } from "@umber-style/core/internal";',
      "import 'react';",
      'const value = 1',
      'const text = x from y',
      'import value',
    ].join('\n')
    assert.deepEqual(readRelativeImports(source), [])
  })
})

describe('measureReachable', () => {
  it('counts the entry and every file it reaches once, in bytes', () => {
    const files = {
      [join('dist', 'index.mjs')]: 'import { a } from "./a.mjs";\nimport "./b.mjs";',
      [join('dist', 'a.mjs')]: 'import { b } from "./b.mjs";\nexport const a = "é"',
      [join('dist', 'b.mjs')]: 'import { a } from "./a.mjs";\nexport const b = 1',
    }
    const bytes = Object.values(files).reduce((sum, text) => sum + Buffer.byteLength(text), 0)
    const read = (file) => files[file]
    assert.deepEqual(measureReachable(join('dist', 'index.mjs'), read), { bytes, files: 3 })
  })
})
