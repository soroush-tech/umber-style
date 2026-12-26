import { parseSync } from 'vite'
import { findEnvironmentRead, readDependencies } from './environment'

/** What the value of `X` in the module `code` depends on that a browser may answer in another way. */
const findRead = (code: string) =>
  findEnvironmentRead(readDependencies(code, parseSync('a.js', code).program, 'X'))

describe('findEnvironmentRead', () => {
  it('finds what Node answers in another way than a browser, and nothing that throws there', () => {
    for (const text of [
      'typeof window',
      'typeof document',
      'navigator',
      'env.SSR',
      'new Date',
      'Math.random',
    ]) {
      expect(findEnvironmentRead(`const a = ${text}`)).toBe(text)
    }
    expect(findEnvironmentRead('const a = new Date, b = navigator')).toBe('new Date')
    expect(
      findEnvironmentRead('window.open(); const typeofwindow = document.title')
    ).toBeUndefined()
  })
})

describe('readDependencies', () => {
  it('follows the names of the declaration through the module', () => {
    expect(findRead(`const b = typeof window; const a = b; export const X = f(a)`)).toBe(
      'typeof window'
    )
    expect(findRead(`function b() { return Math.random() }\nexport const X = f(b)`)).toBe(
      'Math.random'
    )
    expect(findRead(`export const { a } = globalThis, c = 1; export const X = 1`)).toBe(
      'globalThis'
    )
  })

  it('leaves out what only another part of the module reads', () => {
    expect(
      findRead(`import { f } from 'b'
export const X = f({ top: 0 })
export function App() { return () => typeof window }
const other = navigator
export { X as Y, App as Z, other }
export * from 'c';`)
    ).toBeUndefined()
  })

  it('takes every statement that is more than a declaration, as it may change what is declared', () => {
    expect(findRead('const a = {}; a.b = typeof window; export const X = f(a)')).toBe(
      'typeof window'
    )
    expect(findRead('let a = navigator; export const X = 1')).toBe('navigator')
    expect(findRead('export const X = 1; export default function () { return navigator }')).toBe(
      'navigator'
    )
  })
})
