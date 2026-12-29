import { mkdirSync, readFileSync, symlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compactCss, readBlocks } from '../../compiler/src/vitest.app'
import { buildApp, removeApp, writeApp } from './vitest.app'

const PAGE = readFileSync(new URL('../../../docs/vite.md', import.meta.url), 'utf8')

/** The fenced blocks of the page, but those of its Vue part: the files of the example, and the CSS. */
const blocks = readBlocks(PAGE.replace(/^## Vue$[^]*?(?=^## )/m, ''))
const files = Object.fromEntries(
  blocks.filter(({ name }) => name).map(({ name, text }) => [name, text])
)

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('docs/vite.md', () => {
  it('builds the app of the page into the CSS file it shows', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { 'vite.config.ts': _config, ...app } = files
    const page = '<div id="root"></div><script type="module" src="/src/main.tsx"></script>'
    const root = writeApp({ 'index.html': page, ...app })
    // The entry imports React, so the app has it, as an installed one does.
    mkdirSync(path.join(root, 'node_modules'))
    for (const name of ['react', 'react-dom']) {
      const installed = fileURLToPath(new URL(`../node_modules/${name}`, import.meta.url))
      symlinkSync(installed, path.join(root, 'node_modules', name), 'junction')
    }
    try {
      const { css, warnings } = await buildApp(root, {
        build: { rolldownOptions: { external: [/^react(-dom)?(\/|$)/] } },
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
