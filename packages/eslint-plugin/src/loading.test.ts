// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { build } from 'tsdown'
import plugin from './index'
import pkg from '../package.json'

const packageRoot = fileURLToPath(new URL('..', import.meta.url))
const PRESET = './node_modules/@umber-style/eslint-plugin/dist/oxlint.json'
const sample =
  "import { styled } from 'umber-style/react'\n\nexport const Box = styled('div')({ padding: 4 })\n"

describe('ESLint', () => {
  it('loads the plugin with the recommended and the strict config and reports nothing', async () => {
    for (const name of ['recommended', 'strict'] as const) {
      const eslint = new ESLint({
        overrideConfigFile: true,
        overrideConfig: [plugin.configs[name]],
      })
      const [result] = await eslint.lintText(sample, { filePath: 'sample.js' })
      expect(result?.messages).toEqual([])
    }
  })
})

describe('oxlint', () => {
  const project = mkdtempSync(join(tmpdir(), 'umber-eslint-plugin-'))
  // The package as a project installs it: the build and the preset, under its name in node_modules.
  const installed = join(project, 'node_modules', '@umber-style', 'eslint-plugin')

  beforeAll(async () => {
    mkdirSync(join(installed, 'dist'), { recursive: true })
    await build({
      cwd: packageRoot,
      config: join(packageRoot, 'tsdown.config.ts'),
      outDir: join(installed, 'dist'),
      dts: false,
      logLevel: 'silent',
    })
    writeFileSync(
      join(installed, 'package.json'),
      JSON.stringify({
        name: pkg.name,
        version: pkg.version,
        type: 'module',
        exports: {
          '.': { import: './dist/index.mjs', require: './dist/index.cjs' },
          './oxlint.json': './dist/oxlint.json',
        },
      })
    )
    writeFileSync(join(project, 'sample.js'), sample)
  })

  afterAll(() => {
    rmSync(project, { recursive: true, force: true })
  })

  const oxlintBin = join(
    dirname(createRequire(import.meta.url).resolve('oxlint/package.json')),
    'bin',
    'oxlint'
  )
  const lint = (rules: Record<string, string>) => {
    writeFileSync(join(project, '.oxlintrc.json'), JSON.stringify({ extends: [PRESET], rules }))
    const run = spawnSync(process.execPath, [oxlintBin, '--deny-warnings', 'sample.js'], {
      cwd: project,
      encoding: 'utf8',
    })
    return { status: run.status, output: run.stdout + run.stderr }
  }

  it('loads the plugin through the preset, by its package name, and reports nothing', () => {
    expect(lint({})).toEqual({ status: 0, output: '' })
  })

  it('has loaded it under umber-style: a rule it does not have is refused by name', () => {
    const { status, output } = lint({ 'umber-style/no-such-rule': 'error' })
    expect(status).not.toBe(0)
    expect(output).toContain("Rule 'no-such-rule' not found in plugin 'umber-style'")
  })
})
