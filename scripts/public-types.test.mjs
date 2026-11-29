import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { join } from 'node:path'
import { findUnexportedCoreTypes, readCoreNames, readExportedNames } from './public-types.mjs'

describe('readCoreNames', () => {
  it('reads the named imports of the core and of its internal entry, as the core declares them', () => {
    const source = [
      'import { Theme as Theme$1, type Cache, add } from "@umber-style/core";',
      'import type { PropsTaking } from "@umber-style/core/internal";',
      'import { Other } from "@umber-style/react";',
    ].join('\n')
    assert.deepEqual(readCoreNames(source), ['Cache', 'PropsTaking', 'Theme', 'add'])
  })

  it('reads a clause that is broken over lines, and an empty one', () => {
    const source =
      'import {\n  A,\n  B,\n} from "@umber-style/core"\nimport {} from "@umber-style/core"'
    assert.deepEqual(readCoreNames(source), ['A', 'B'])
  })

  it('reads the inline types, once each', () => {
    const source = [
      'declare const a: import("@umber-style/core").KeyframesOptions',
      'declare const b: import("@umber-style/core").KeyframesOptions<import("@umber-style/core/internal").PropsTaking<1, 2, 3>>',
      'declare const c: import("react").ReactNode',
    ].join('\n')
    assert.deepEqual(readCoreNames(source), ['KeyframesOptions', 'PropsTaking'])
  })

  it('reads nothing from a file that names no type of the core', () => {
    assert.deepEqual(readCoreNames('export declare const a: 1'), [])
  })
})

describe('readExportedNames', () => {
  it('reads export clauses, with the type marker and the renames', () => {
    const source = 'export { type A, B as C, d };\nexport type { E, F as G }\nexport {} from "x"'
    assert.deepEqual([...readExportedNames(source)].sort(), ['A', 'C', 'E', 'G', 'd'])
  })

  it('reads exported declarations', () => {
    const source = [
      'export declare const a: 1',
      'export interface B {}',
      'export type C = 1',
      'export declare function d(): void',
    ].join('\n')
    assert.deepEqual([...readExportedNames(source)].sort(), ['B', 'C', 'a', 'd'])
  })
})

describe('findUnexportedCoreTypes', () => {
  const files = {
    [join('dist', 'index.d.mts')]: [
      'import { Shape } from "./types.mjs";',
      'import { Theme as Theme$1, Kept } from "@umber-style/core";',
      'export { type Kept, Shape };',
    ].join('\n'),
    [join('dist', 'types.d.mts')]: [
      'import { Missing, Kept } from "@umber-style/core";',
      'import { Shape as Again } from "./index.mjs";',
      'export declare type Shape = import("@umber-style/core").Inline',
    ].join('\n'),
  }
  const read = (file) => files[file]

  it('lists the types that the entry and the files it reaches name and the entry does not export', () => {
    assert.deepEqual(findUnexportedCoreTypes(join('dist', 'index.d.mts'), read), [
      'Inline',
      'Missing',
      'Theme',
    ])
  })

  it('reads only the entry when it is shallow', () => {
    assert.deepEqual(
      findUnexportedCoreTypes(join('dist', 'index.d.mts'), read, { isShallow: true }),
      ['Theme']
    )
  })

  it('lists nothing when every type is exported', () => {
    const complete = {
      ...files,
      [join('dist', 'index.d.mts')]:
        'export { Inline, Missing, Theme, Kept }\nimport { Kept } from "@umber-style/core"',
    }
    assert.deepEqual(
      findUnexportedCoreTypes(join('dist', 'index.d.mts'), (file) => complete[file]),
      []
    )
  })
})
