// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

describe('ESLint, fixing', () => {
  it('applies the fixes of every pass: all the texts become helpers, and the import is made once', async () => {
    const eslint = new ESLint({
      overrideConfigFile: true,
      fix: true,
      overrideConfig: [{ languageOptions: { sourceType: 'module' } }, plugin.configs.recommended],
    })
    const code =
      "import { createStyle } from 'umber-style/react'\nconst theme = { space: ['4px', '1.5rem'], motion: { duration: { fast: '150ms' } } }\ncreateStyle(theme)\n"
    const [result] = await eslint.lintText(code, { filePath: 'theme.js' })
    expect(result?.output).toBe(
      "import { createStyle, px, rem, ms } from 'umber-style/react'\nconst theme = { space: [px(4), rem(1.5)], motion: { duration: { fast: ms(150) } } }\ncreateStyle(theme)\n"
    )
    expect(result?.messages).toEqual([])
  })
})

/** One file for each rule, in TypeScript (a theme with `as const`), and one the rules leave alone. */
const fixtures = {
  'prefer-unit-helpers.ts':
    "import { createStyle } from 'umber-style/react'\nconst theme = { space: [px(0)], sizes: ['4px'], letterSpacings: ['-0.05em'], motion: { duration: { fast: '0.2s' } } } as const\nexport const style = createStyle(theme)\n",
  'no-bare-theme-length.ts':
    "import { createStyle } from 'umber-style/react'\nexport const style = createStyle({ space: [0, 4], motion: { duration: { fast: 150 } } } satisfies object)\n",
  'no-deprecated-options.ts':
    "import { createStyle, configure } from 'umber-style/react'\nconfigure({ timeKeys: [] })\nexport const style = createStyle({}, { lengthKeys: ['space'] })\n",
  'no-deprecated-imports.ts':
    "import { UmberCache } from '@umber-style/react/next'\nimport type { Options } from '@umber-style/react/next'\nexport { UmberCache, type Options }\nexport const next = import('@umber-style/react/next')\n",
  'no-styled-in-render.tsx':
    "import { styled, css } from 'umber-style/react'\nexport function Card() {\n  const Box = styled('div')({ padding: 4 })\n  return <Box className={css({ margin: 1 }) as string} />\n}\n",
  'no-live-value-on-plain-element.tsx':
    "import { apply, useStyleValue } from 'umber-style/react'\nexport function Slider() {\n  const [width] = useStyleValue(10)\n  return <div {...apply({ width })} />\n}\n",
  'no-layout-animation.ts':
    "import { keyframes, css } from 'umber-style/react'\nexport const slide = keyframes({ from: { left: 0 }, to: { left: 10 } } as const)\nexport const grow = css({ transition: 'width 1s, opacity 1s' })\n",
  'no-token-arithmetic.ts':
    "import { styled } from 'umber-style/react'\nexport const Box = styled('div')(({ theme }) => ({ padding: theme.space[1] * 2, margin: -theme.space[2] }))\n",
  'no-inline-style.tsx': 'export function Bar() {\n  return <div style={{ width: 1 }} />\n}\n',
  'prefer-style-value.tsx':
    "import { styled } from 'umber-style/react'\nconst Box = styled('div')({})\nexport function Bar({ width }: { width: number }) {\n  return <Box style={{ width }} />\n}\n",
  'hybrid-transform.ts':
    "import { useTransformValue } from '@umber-style/motion/react-hybrid'\nexport const double = useTransformValue(() => a.value)\n",
  'no-em-in-native-sheet.ts':
    "import { StyleSheet, css, em } from 'umber-style/react-hybrid'\nexport const sheet = StyleSheet.create({ a: { letterSpacing: em(-0.05) } })\nexport const b = css({ margin: '1em' })\n",
  'configure-in-own-file.tsx':
    "import { compiled } from '@umber-style/vite-react/runtime'\nimport { configure } from '@umber-style/react'\nimport { createRoot } from 'react-dom/client'\nconfigure({ plugins: [compiled()] })\ncreateRoot(document.getElementById('root')).render(<div />)\n",
  'left-alone.ts':
    "import { createStyle } from 'other'\nexport const style = createStyle({ space: [4, '4px'] }, { lengthKeys: [] })\n",
}

describe('ESLint, a rule of recommended', () => {
  it('reports configure-in-own-file on its fixture, at compiled()', async () => {
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: [
        {
          files: ['**/*.tsx'],
          languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        },
        plugin.configs.recommended,
      ],
    })
    const [result] = await eslint.lintText(fixtures['configure-in-own-file.tsx'], {
      filePath: 'main.tsx',
    })
    expect(result?.messages.map(({ ruleId, line }) => [ruleId, line])).toEqual([
      ['umber-style/configure-in-own-file', 4],
    ])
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
    mkdirSync(join(project, 'fixtures'))
    for (const [name, code] of Object.entries(fixtures)) {
      writeFileSync(join(project, 'fixtures', name), code)
    }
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

  /** What oxlint reports for the fixtures, the rule of each by file: the same ids as in ESLint. */
  const report = (args: string[] = [], rules: Record<string, unknown> = {}) => {
    writeFileSync(join(project, '.oxlintrc.json'), JSON.stringify({ extends: [PRESET], rules }))
    const run = spawnSync(process.execPath, [oxlintBin, '--format', 'json', ...args, 'fixtures'], {
      cwd: project,
      encoding: 'utf8',
    })
    const { diagnostics } = JSON.parse(run.stdout) as {
      diagnostics: { code: string; filename: string }[]
    }
    const byFile: Record<string, string[]> = {}
    for (const { code, filename } of diagnostics) {
      const file = filename.slice(filename.lastIndexOf('/') + 1)
      byFile[file] = [...(byFile[file] ?? []), code]
    }
    return byFile
  }

  it('reports each rule on its fixture, with the same rule ids, and nothing on the fixture that has none', () => {
    expect(report()).toEqual({
      'prefer-unit-helpers.ts': [
        'umber-style(prefer-unit-helpers)',
        'umber-style(prefer-unit-helpers)',
        'umber-style(prefer-unit-helpers)',
      ],
      'no-bare-theme-length.ts': [
        'umber-style(no-bare-theme-length)',
        'umber-style(no-bare-theme-length)',
      ],
      'no-deprecated-options.ts': [
        'umber-style(no-deprecated-options)',
        'umber-style(no-deprecated-options)',
      ],
      'no-deprecated-imports.ts': [
        'umber-style(no-deprecated-imports)',
        'umber-style(no-deprecated-imports)',
        'umber-style(no-deprecated-imports)',
      ],
      'no-styled-in-render.tsx': [
        'umber-style(no-styled-in-render)',
        'umber-style(no-styled-in-render)',
      ],
      'no-live-value-on-plain-element.tsx': ['umber-style(no-live-value-on-plain-element)'],
      'no-layout-animation.ts': [
        'umber-style(no-layout-animation)',
        'umber-style(no-layout-animation)',
        'umber-style(no-layout-animation)',
      ],
      'no-token-arithmetic.ts': [
        'umber-style(no-token-arithmetic)',
        'umber-style(no-token-arithmetic)',
      ],
      'hybrid-transform.ts': ['umber-style(hybrid-transform)', 'umber-style(hybrid-transform)'],
      'configure-in-own-file.tsx': ['umber-style(configure-in-own-file)'],
      'no-em-in-native-sheet.ts': [
        'umber-style(no-em-in-native-sheet)',
        'umber-style(no-em-in-native-sheet)',
      ],
    })
  })

  it('reports prefer-style-value once it is turned on, as strict does, and not before', () => {
    expect(
      report([], { 'umber-style/prefer-style-value': 'error' })['prefer-style-value.tsx']
    ).toEqual(['umber-style(prefer-style-value)'])
  })

  it('reports no-inline-style once it is turned on, as strict does, and not before', () => {
    expect(report([], { 'umber-style/no-inline-style': 'error' })['no-inline-style.tsx']).toEqual([
      'umber-style(no-inline-style)',
    ])
  })

  it('fixes prefer-unit-helpers, the import too (a pass of oxlint skips a fix that overlaps another, so a pass for each import added)', () => {
    report(['--fix'])
    report(['--fix'])
    report(['--fix'])
    expect(readFileSync(join(project, 'fixtures', 'prefer-unit-helpers.ts'), 'utf8')).toBe(
      "import { createStyle, px, em, s } from 'umber-style/react'\nconst theme = { space: [px(0)], sizes: [px(4)], letterSpacings: [em(-0.05)], motion: { duration: { fast: s(0.2) } } } as const\nexport const style = createStyle(theme)\n"
    )
  })

  it('gives the options of a rule to it: allow leaves a property out', () => {
    const rules = { 'umber-style/no-layout-animation': ['error', { allow: ['left', 'width'] }] }
    expect(report([], rules)['no-layout-animation.ts']).toBeUndefined()
  })

  it('gives the settings of the config to the rules: a listed source is read as UmberStyle', () => {
    mkdirSync(join(project, 'listed'), { recursive: true })
    writeFileSync(
      join(project, 'listed', 'gild.ts'),
      "import { keyframes } from '@gild-ui/react'\nexport const slide = keyframes({ from: { left: 0 } })\n"
    )
    const run = (settings: object) => {
      writeFileSync(
        join(project, '.oxlintrc.json'),
        JSON.stringify({ extends: [PRESET], settings })
      )
      const result = spawnSync(process.execPath, [oxlintBin, '--format', 'json', 'listed'], {
        cwd: project,
        encoding: 'utf8',
      })
      return (JSON.parse(result.stdout) as { diagnostics: { code: string }[] }).diagnostics.map(
        ({ code }) => code
      )
    }
    expect(run({})).toEqual([])
    expect(run({ 'umber-style': { sources: ['@gild-ui/*'] } })).toEqual([
      'umber-style(no-layout-animation)',
    ])
  })

  it('gives realParts to no-token-arithmetic: a listed part is read as real numbers', () => {
    mkdirSync(join(project, 'real'), { recursive: true })
    writeFileSync(
      join(project, 'real', 'transitions.ts'),
      "import { styled } from 'umber-style/react'\nexport const Box = styled('div')(({ theme }) => ({ padding: theme.transitions.fast * 2 }))\n"
    )
    const run = (settings: object) => {
      writeFileSync(
        join(project, '.oxlintrc.json'),
        JSON.stringify({ extends: [PRESET], settings })
      )
      const result = spawnSync(process.execPath, [oxlintBin, '--format', 'json', 'real'], {
        cwd: project,
        encoding: 'utf8',
      })
      return (JSON.parse(result.stdout) as { diagnostics: { code: string }[] }).diagnostics.map(
        ({ code }) => code
      )
    }
    expect(run({})).toEqual(['umber-style(no-token-arithmetic)'])
    expect(run({ 'umber-style': { realParts: ['transitions'] } })).toEqual([])
  })

  it('loads the plugin through the preset, by its package name, and reports nothing', () => {
    const { status, output } = lint({})
    expect(status).toBe(0)
    expect(output).not.toContain('umber-style(')
  })

  it('has loaded it under umber-style: a rule it does not have is refused by name', () => {
    const { status, output } = lint({ 'umber-style/no-such-rule': 'error' })
    expect(status).not.toBe(0)
    expect(output).toContain("Rule 'no-such-rule' not found in plugin 'umber-style'")
  })

  it('loads a plugin a library made with createPlugin, through its own preset, with no settings', () => {
    // What a library publishes: the plugin, and a preset that names it by its own package.
    const library = join(project, 'node_modules', '@gild-ui', 'eslint-plugin')
    mkdirSync(library, { recursive: true })
    writeFileSync(
      join(library, 'package.json'),
      JSON.stringify({
        name: '@gild-ui/eslint-plugin',
        version: '1.0.0',
        type: 'module',
        exports: { '.': './index.js', './oxlint.json': './oxlint.json' },
      })
    )
    // The entry and the script that writes the preset are the ones docs/linting.md shows.
    const page = readFileSync(join(packageRoot, '../../docs/linting.md'), 'utf8')
    for (const file of ['index.js', 'write-oxlint.js']) {
      const code = page.split(`\`\`\`js\n// ${file}\n`)[1]!.split('\n```')[0]!
      writeFileSync(join(library, file), `${code}\n`)
    }
    const written = spawnSync(process.execPath, ['write-oxlint.js'], {
      cwd: library,
      encoding: 'utf8',
    })
    expect(written.stderr).toBe('')
    mkdirSync(join(project, 'library'))
    writeFileSync(
      join(project, 'library', 'both.ts'),
      "import { keyframes } from '@gild-ui/react'\nimport { transition } from '@umber-style/motion'\nexport const slide = keyframes({ from: { left: 0 } })\nexport const grow = transition({ property: 'width' })\n"
    )
    writeFileSync(
      join(project, '.oxlintrc.json'),
      JSON.stringify({ extends: ['./node_modules/@gild-ui/eslint-plugin/oxlint.json'] })
    )
    const run = spawnSync(process.execPath, [oxlintBin, '--format', 'json', 'library'], {
      cwd: project,
      encoding: 'utf8',
    })
    const { diagnostics } = JSON.parse(run.stdout) as { diagnostics: { code: string }[] }
    expect(diagnostics.map(({ code }) => code)).toEqual([
      'gild(no-layout-animation)',
      'gild(no-layout-animation)',
    ])
  })
})
