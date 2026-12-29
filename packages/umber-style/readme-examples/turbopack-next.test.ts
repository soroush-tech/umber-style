// @vitest-environment node
// readme:config start
// next.config.ts
import { withUmber } from '@umber-style/turbopack-next'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {}

export default withUmber(nextConfig)
// readme:config end

// readme:setup start
// app/setup.ts, imported by the modules that call styled
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/turbopack-next/runtime'

// With `serverTheme` for an app that has a theme.
configure({ prefix: 'app', plugins: [compiled()] })
// readme:setup end

import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getEngine } from '@umber-style/react'
import { compactCss, readBlocks } from '../../compiler/src/vitest.app'

// The same config as the region above exports.
const config = withUmber(nextConfig)

// Read before the tests, which each start with no configuration.
const { cache } = getEngine()

const PAGE = readFileSync(new URL('../../../docs/turbopack.md', import.meta.url), 'utf8')
/** The fenced blocks of the page: the files of its example, and the CSS. */
const blocks = readBlocks(PAGE)

it('gives Next.js its config as it is outside a build', async () => {
  const resolved = await config('phase-development-server', { defaultConfig: {} })
  expect(resolved).toEqual({})
})

it('configures the default style with the plugin of the run time', () => {
  expect(cache.fingerprint).toContain(';g=compiled')
  expect(cache.prefix).toBe('app')
})

it('writes the CSS file that docs/turbopack.md shows for the app of the page', async () => {
  // Inside the package, so that the app resolves the packages as an installed one does.
  const root = mkdtempSync(fileURLToPath(new URL('../.turbopack-docs-', import.meta.url)))
  const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root)
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    for (const { name, text } of blocks.filter(({ name }) => name?.startsWith('app/'))) {
      const file = path.join(root, name as string)
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, text)
    }
    const built = await config('phase-production-build', { defaultConfig: {} })
    expect(Object.keys(built.turbopack?.rules ?? {})).toEqual(['*.ts', '*.tsx', '*.js', '*.jsx'])
    const out = path.join(root, '.umber')
    const file = readdirSync(out).find((name) => /^Button\.ts-.*\.css$/.test(name))
    const css = readFileSync(path.join(out, file as string), 'utf8')
    const expected = blocks.find(({ language }) => language === 'css')?.text ?? ''
    // The page shows it with line breaks, which the formatter of the repository adds.
    expect(compactCss(css.replaceAll(/(?<=app-button-root-)\w+/g, 'HASH'))).toBe(
      compactCss(expected)
    )
    expect(warn).not.toHaveBeenCalled()
  } finally {
    cwd.mockRestore()
    warn.mockRestore()
    delete process.env.__UMBER_STYLE_COMPILED_BY
    rmSync(root, { recursive: true, force: true })
  }
}, 60_000)
