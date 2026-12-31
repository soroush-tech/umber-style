import { readExportNames, readTargets } from './exports'

const reader = (files: Record<string, string>) => (path: string) => files[path]!

describe('readExportNames', () => {
  it('reads the lists, the declarations and the files an export * names', () => {
    const read = reader({
      'src/index.ts': [
        "export { a, type b, c as d } from './c'",
        'export type {',
        '  E, // a comment',
        "} from './e'",
        '/** export const hidden = 1 */',
        'export function f(x: number): void',
        'export function f(x: string): void',
        "export type * from './types'",
        "export * from './more'",
      ].join('\n'),
      'src/types.ts': 'export interface G {}\nexport declare function h(): void',
      'src/more.ts': "export const i = '/*'\nexport enum j {}\n",
    })
    expect(readExportNames('src/index.ts', read)).toEqual([
      'a',
      'b',
      'd',
      'E',
      'f',
      'G',
      'h',
      'i',
      'j',
    ])
  })

  it('follows an export * to a .tsx file and to the index of a folder', () => {
    const read = reader({
      'src/index.ts': "export * from './view'\nexport * from './folder'\nexport * from './set'",
      'src/view.tsx': 'export const a = 1',
      'src/folder/index.ts': "export * from './deep'",
      'src/folder/deep.ts': 'export const b = 1',
      'src/set/index.tsx': 'export const c = 1',
    })
    expect(readExportNames('src/index.ts', read)).toEqual(['a', 'b', 'c'])
  })

  it('takes a default export of a name that is exported by name too', () => {
    const read = reader({
      'src/value.ts': 'export const a = 1\nexport default a',
      'src/function.ts': 'export default function b() {}\nexport { b }',
    })
    expect(readExportNames('src/value.ts', read)).toEqual(['a'])
    expect(readExportNames('src/function.ts', read)).toEqual(['b'])
  })

  it('reads the names of an object that is taken apart', () => {
    const read = reader({
      'src/index.ts': 'export const {\n  a,\n  b: c,\n  d = 1,\n} = make()',
      'src/list.ts': 'export const [e] = make()',
    })
    expect(readExportNames('src/index.ts', read)).toEqual(['a', 'c', 'd'])
    expect(() => readExportNames('src/list.ts', read)).toThrow('cannot read "export const [e]')
  })

  it('throws for what it cannot read', () => {
    const read = reader({
      'src/default.ts': 'export default 1',
      'src/named.ts': 'export default function c() {}',
      'src/star.ts': "export * from '@umber-style/core'",
      'src/lost.ts': "export * from './nowhere'",
    })
    expect(() => readExportNames('src/default.ts', read)).toThrow('cannot read "export default 1"')
    expect(() => readExportNames('src/named.ts', read)).toThrow('cannot read "export default')
    expect(() => readExportNames('src/star.ts', read)).toThrow('cannot follow "@umber-style/core"')
    expect(() => readExportNames('src/lost.ts', read)).toThrow('cannot follow "./nowhere"')
    expect(() => readExportNames('src/gone.ts', read)).toThrow('src/gone.ts: no such file')
  })
})

describe('readTargets', () => {
  it('gives each file of each condition once', () => {
    expect(readTargets('./src/a.ts')).toEqual(['./src/a.ts'])
    expect(
      readTargets({ types: './src/a.ts', 'react-native': './src/b.ts', default: './src/a.ts' })
    ).toEqual(['./src/a.ts', './src/b.ts'])
  })
})
