import vue from '@vitejs/plugin-vue'
import { mkdirSync, readFileSync, symlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compactCss, readBlocks } from '../../compiler/src/vitest.app'
import { umber } from './index'
import { buildApp, removeApp, writeApp } from './vitest.app'

const PAGE = readFileSync(new URL('../../../docs/vite.md', import.meta.url), 'utf8')

/** The files of the Vue part of the page, and the CSS file that the page shows for both bindings. */
const [part] = /^## Vue$[^]*?(?=^## )/m.exec(PAGE) ?? ['']
const files = Object.fromEntries(
  readBlocks(part)
    .filter(({ name }) => name)
    .map(({ name, text }) => [name, text])
)
const blocks = readBlocks(PAGE)

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('docs/vite.md', () => {
  it('builds the app of the Vue part into the CSS file the page shows', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { 'vite.config.ts': _config, ...app } = files
    const page = '<div id="root"></div><script type="module" src="/src/main.ts"></script>'
    const root = writeApp({ 'index.html': page, ...app })
    // The entry imports Vue, so the app has it, as an installed one does.
    mkdirSync(path.join(root, 'node_modules'))
    for (const name of ['vue']) {
      const installed = fileURLToPath(new URL(`../node_modules/${name}`, import.meta.url))
      symlinkSync(installed, path.join(root, 'node_modules', name), 'junction')
    }
    try {
      const { css, warnings } = await buildApp(root, {
        plugins: [vue(), umber()],
        build: { rolldownOptions: { external: [/^vue(\/|$)/] } },
      })
      const expected = blocks.find(({ language }) => language === 'css')?.text ?? ''
      const text = css['index.css'].replaceAll(/(?<=app-button-root-)\w+/g, 'HASH')
      // The page shows it with line breaks, which the formatter of the repository adds.
      expect(compactCss(text)).toBe(compactCss(expected))
      expect(warnings).toEqual([])
    } finally {
      removeApp(root)
    }
  })
})
