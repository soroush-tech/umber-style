import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLeftOut } from './leftOut'

const ID = 'virtual:umber-nuxt/left-out'

type Hooks = {
  generateBundle(this: unknown, options: unknown, bundle: object): void
  resolveId(source: string): string | undefined
  load(source: string): string | undefined
}

const create = () => createLeftOut() as unknown as Hooks

const environment = (consumer: string, outDir: string) => ({
  environment: { config: { consumer, build: { outDir } } },
})

it('gives nothing before a build for the browser, as in nuxt dev', () => {
  const plugin = create()
  expect(plugin.resolveId(ID)).toBe(`\0${ID}`)
  expect(plugin.resolveId('other')).toBeUndefined()
  expect(plugin.load('other')).toBeUndefined()
  expect(plugin.load(`\0${ID}`)).toBe('export const styles = {}\nexport const files = []')
})

it('gives what the CSS files of the browser hold, and the files of the entry', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'umber-left-out-'))
  mkdirSync(join(outDir, '.vite'))
  writeFileSync(join(outDir, '.vite', 'umber.json'), '{"a.css":{}}')
  const plugin = create()

  plugin.generateBundle.call(environment('client', outDir), undefined, {
    entry: { type: 'chunk', isEntry: true, viteMetadata: { importedCss: new Set(['a.css']) } },
    bare: { type: 'chunk', isEntry: true },
    lazy: { type: 'chunk', isEntry: false, viteMetadata: { importedCss: new Set(['b.css']) } },
    asset: { type: 'asset' },
  })
  // The build of the server changes nothing.
  plugin.generateBundle.call(environment('server', 'elsewhere'), undefined, {})

  expect(plugin.load(`\0${ID}`)).toBe(
    'export const styles = {"a.css":{}}\nexport const files = ["a.css"]'
  )
  rmSync(outDir, { recursive: true })
})
