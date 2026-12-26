import { mkdirSync, readFileSync, symlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildApp, removeApp, writeApp } from './vitest.app'

const PAGE = readFileSync(new URL('../../../docs/vite.md', import.meta.url), 'utf8')

/** The fenced blocks of the page: the files, by the name on their first line, and the CSS. */
const blocks = [...PAGE.matchAll(/^```(\w+)\n(?:\/\/ (\S+)\n)?([^]*?)^```$/gm)]
const files = Object.fromEntries(
  blocks.filter(([, , name]) => name).map(([, , name, text]) => [name, text])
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
      const [, , , expected] = blocks.find(([, language]) => language === 'css') ?? []
      const text = css['index.css'].replaceAll(/(?<=app-button-root-)\w+/g, 'HASH')
      // The page shows it with line breaks, which the formatter of the repository adds.
      const compact = (value: string) => value.replaceAll(/\s+|;(?=\s*})/g, '')
      expect(compact(text)).toBe(compact(expected))
      expect(warnings).toEqual([])
    } finally {
      removeApp(root)
    }
  })
})
