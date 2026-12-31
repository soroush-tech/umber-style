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

  it('throws for what it cannot read', () => {
    const read = reader({
      'src/default.ts': 'export default 1',
      'src/star.ts': "export * from '@umber-style/core'",
    })
    expect(() => readExportNames('src/default.ts', read)).toThrow('cannot read "export default 1"')
    expect(() => readExportNames('src/star.ts', read)).toThrow('cannot follow "@umber-style/core"')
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
