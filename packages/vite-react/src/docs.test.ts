import { readFileSync } from 'node:fs'
import { umber } from './index'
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
    const { 'vite.config.ts': config, ...app } = files
    const [, setup] = /umber\({ setup: '(.*)' }\)/.exec(config) ?? []
    const page = '<div id="root"></div><script type="module" src="/src/main.tsx"></script>'
    const root = writeApp({ 'index.html': page, ...app })
    try {
      const { css, warnings } = await buildApp(root, {
        plugins: [umber({ setup })],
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
