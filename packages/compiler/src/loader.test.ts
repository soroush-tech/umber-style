import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import loadCompiled, { nameOutput } from './loader'

const SOURCE = 'export const one = 1'
let out: string

/** What the loader gives for `file` with the text `source`. */
function load(file: string, source: string): string {
  const context = { resourcePath: file, getOptions: () => ({ out, version: 'one' }) }
  return loadCompiled.call(context, source)
}

beforeEach(() => {
  out = mkdtempSync(path.join(tmpdir(), 'umber-loader-'))
})

afterEach(() => {
  rmSync(out, { recursive: true, force: true })
})

describe('nameOutput', () => {
  it('is one name for a file with either separator, and another for another file or text', () => {
    const name = nameOutput('C:/app/kit.ts', SOURCE)
    expect(name).toMatch(/^[\da-f]{32}\.txt$/)
    expect(nameOutput('C:\\app\\kit.ts', SOURCE)).toBe(name)
    expect(nameOutput('C:/app/other.ts', SOURCE)).not.toBe(name)
    expect(nameOutput('C:/app/kit.ts', `${SOURCE}0`)).not.toBe(name)
  })
})

describe('loadCompiled', () => {
  it('gives the code that was made of this very text, also for a path with backslashes', () => {
    writeFileSync(path.join(out, nameOutput('C:/app/kit.ts', SOURCE)), 'compiled')
    expect(load('C:\\app\\kit.ts', SOURCE)).toBe('compiled')
  })

  it('gives the module as it is when no code was made of it, or of another text of it', () => {
    writeFileSync(path.join(out, nameOutput('C:/app/kit.ts', SOURCE)), 'compiled')
    expect(load('C:/app/other.ts', SOURCE)).toBe(SOURCE)
    expect(load('C:/app/kit.ts', `${SOURCE}0`)).toBe(`${SOURCE}0`)
  })
})
