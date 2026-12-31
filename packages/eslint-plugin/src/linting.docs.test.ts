// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Linter } from 'eslint'
import plugin, { createPlugin } from './index'
import pkg from '../package.json'

// The examples of docs/linting.md and of the page of the rules, rules.docs.md. Each one is run by the
// rules here, and the pages are checked against this file: every fenced example of them must be one of
// these, character for character, so a snippet that no rule has seen fails the run.

const page = readFileSync(
  fileURLToPath(new URL('../../../docs/linting.md', import.meta.url)),
  'utf8'
)
const rulesPage = readFileSync(fileURLToPath(new URL('./rules.docs.md', import.meta.url)), 'utf8')
const readmeExamples = readFileSync(
  fileURLToPath(
    new URL('../../umber-style/readme-examples/eslint-plugin.test.ts', import.meta.url)
  ),
  'utf8'
)

interface Example {
  /** The code that the rule reports. */
  invalid: string
  /** The code that it does not. */
  valid: string
}

const examples: Record<string, Example> = {
  // region: prefer-unit-helpers
  'prefer-unit-helpers': {
    invalid: `import { createStyle } from '@umber-style/react'

const theme = {
  space: ['4px', '8px'],
  letterSpacings: { tight: '-0.05em' },
  motion: { duration: { fast: '150ms', slow: '2.02s' } },
}
export const style = createStyle(theme)`,
    valid: `import { createStyle, px, em, ms, s } from '@umber-style/react'

const theme = {
  space: [px(4), px(8)],
  letterSpacings: { tight: em(-0.05) },
  motion: { duration: { fast: ms(150), slow: s(2.02) } },
}
export const style = createStyle(theme)`,
  },
  // endregion: prefer-unit-helpers
  // region: no-bare-theme-length
  'no-bare-theme-length': {
    invalid: `import { createStyle } from '@umber-style/react'

export const style = createStyle({ space: [0, 4, 8], motion: { duration: { fast: 150 } } })`,
    valid: `import { createStyle, px, ms } from '@umber-style/react'

export const style = createStyle({
  space: [0, px(4), px(8)],
  motion: { duration: { fast: ms(150) } },
})`,
  },
  // endregion: no-bare-theme-length
  // region: no-deprecated-options
  'no-deprecated-options': {
    invalid: `import { createStyle, px } from '@umber-style/react'

export const style = createStyle({ space: [px(0), px(4)] }, { lengthKeys: ['space'] })`,
    valid: `import { createStyle, px } from '@umber-style/react'

export const style = createStyle({ space: [px(0), px(4)] })`,
  },
  // endregion: no-deprecated-options
  // region: no-deprecated-imports
  'no-deprecated-imports': {
    invalid: `import { StyleRegistry } from '@umber-style/react/next'`,
    valid: `import { StyleRegistry } from '@umber-style/next'`,
  },
  // endregion: no-deprecated-imports
  // region: hybrid-transform
  'hybrid-transform': {
    invalid: `import { useTransformValue } from '@umber-style/motion/react-hybrid'

export function useDouble(source) {
  return useTransformValue(() => {
    return source.value * 2
  })
}`,
    valid: `import { useTransformValue } from '@umber-style/motion/react-hybrid'

export function useDouble(source) {
  return useTransformValue(() => {
    'worklet'
    return source.get() * 2
  })
}`,
  },
  // endregion: hybrid-transform
  // region: configure-in-own-file
  'configure-in-own-file': {
    invalid: `// src/main.jsx
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'
import { createRoot } from 'react-dom/client'
import { App } from './App'

configure({ prefix: 'app', plugins: [compiled()] })
createRoot(document.getElementById('root')).render(<App />)`,
    valid: `// src/main.jsx
import './setup'
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')).render(<App />)`,
  },
  // endregion: configure-in-own-file
  // region: no-token-arithmetic
  'no-token-arithmetic': {
    invalid: `import { styled } from '@umber-style/react'

export const Box = styled('div')(({ theme }) => ({ padding: theme.space[1] * 2 }))`,
    valid: `import { styled, multiply } from '@umber-style/react'

export const Box = styled('div')(({ theme }) => ({ padding: multiply(theme.space[1], 2) }))`,
  },
  // endregion: no-token-arithmetic
  // region: no-em-in-native-sheet
  'no-em-in-native-sheet': {
    invalid: `import { StyleSheet, em } from '@umber-style/react-hybrid'

export const sheet = StyleSheet.create({ title: { fontSize: 20, letterSpacing: em(-0.05) } })`,
    valid: `import { styled, em } from '@umber-style/react-hybrid'

export const Title = styled('h1')({ fontSize: 20, letterSpacing: em(-0.05) })`,
  },
  // endregion: no-em-in-native-sheet
  // region: no-styled-in-render
  'no-styled-in-render': {
    invalid: `import { styled } from '@umber-style/react'

export function Card({ children }) {
  const Box = styled('div')({ padding: 8 })
  return <Box>{children}</Box>
}`,
    valid: `import { styled } from '@umber-style/react'

const Box = styled('div')({ padding: 8 })

export function Card({ children }) {
  return <Box>{children}</Box>
}`,
  },
  // endregion: no-styled-in-render
  // region: prefer-style-value
  'prefer-style-value': {
    invalid: `import { styled } from '@umber-style/react'

const Bar = styled('div')({ height: 4 })

export function Progress({ percent }) {
  return <Bar style={{ width: \`\${percent}%\` }} />
}`,
    valid: `import { styled, useStyleValue } from '@umber-style/react'

const Bar = styled('div')({ height: 4 })

export function Progress() {
  const [width, setWidth] = useStyleValue('0%')
  return <Bar style={{ width }} onClick={() => setWidth('50%')} />
}`,
  },
  // endregion: prefer-style-value
  // region: no-live-value-on-plain-element
  'no-live-value-on-plain-element': {
    invalid: `import { apply, useStyleValue } from '@umber-style/react'

export function Thumb() {
  const [left] = useStyleValue('10%')
  return <div {...apply({ left })} />
}`,
    valid: `import { styled, useStyleValue } from '@umber-style/react'

const Box = styled('div')({ position: 'absolute' })

export function Thumb() {
  const [left] = useStyleValue('10%')
  return <Box style={{ left }} />
}`,
  },
  // endregion: no-live-value-on-plain-element
  // region: no-layout-animation
  'no-layout-animation': {
    invalid: `import { keyframes } from '@umber-style/react'

export const slide = keyframes({ from: { left: 0 }, to: { left: 200 } })`,
    valid: `import { keyframes } from '@umber-style/react'

export const slide = keyframes({
  from: { transform: 'translateX(0)' },
  to: { transform: 'translateX(200px)' },
})`,
  },
  // endregion: no-layout-animation
  // region: no-inline-style
  'no-inline-style': {
    invalid: `export function Card() {
  return <div style={{ width: 240 }}>Card</div>
}`,
    valid: `import { styled } from '@umber-style/react'

const Box = styled('div')({ width: 240 })

export function Card() {
  return <Box>Card</Box>
}`,
  },
  // endregion: no-inline-style
}

// region: setup-module
const setupModule = `// src/setup.js
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'

configure({ prefix: 'app', plugins: [compiled()] })`
// endregion: setup-module

/** Where each rule is on: `strict` adds two to `recommended`. */
const STRICT_ONLY = ['prefer-style-value', 'no-inline-style']

const eslintStrict = `// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [umberStyle.configs.strict]`

// region: eslint-off
const eslintOff = `// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { rules: { 'umber-style/no-layout-animation': 'off' } },
]`
// endregion: eslint-off

const oxlintPreset = `{
  "extends": ["./node_modules/@umber-style/eslint-plugin/dist/oxlint.json"]
}`

// region: oxlint-strict
const oxlintStrict = `{
  "extends": ["./node_modules/@umber-style/eslint-plugin/dist/oxlint.json"],
  "rules": {
    "umber-style/prefer-style-value": "error",
    "umber-style/no-inline-style": "error"
  }
}`
// endregion: oxlint-strict

// region: eslint-sources
const eslintSources = `// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { settings: { 'umber-style': { sources: ['@gild-ui/react', '@gild-ui/react/motion'] } } },
]`
// endregion: eslint-sources

// region: oxlint-sources
const oxlintSources = `{
  "extends": ["./node_modules/@umber-style/eslint-plugin/dist/oxlint.json"],
  "settings": { "umber-style": { "sources": ["@gild-ui/react", "@gild-ui/react/motion"] } }
}`
// endregion: oxlint-sources

// region: eslint-local-source
const eslintLocalSource = `// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { settings: { 'umber-style': { sources: ['**/engine/styleEngine'] } } },
]`
// endregion: eslint-local-source

// region: eslint-real-parts
const eslintRealParts = `// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { settings: { 'umber-style': { realParts: ['transitions'] } } },
]`
// endregion: eslint-real-parts

// region: eslint-allow
const eslintAllow = `// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { rules: { 'umber-style/no-layout-animation': ['error', { allow: ['height', 'width'] }] } },
]`
// endregion: eslint-allow

// region: library-package
const libraryPackage = `{
  "name": "@gild-ui/eslint-plugin",
  "type": "module",
  "exports": { ".": "./index.js", "./oxlint.json": "./oxlint.json" },
  "files": ["index.js", "oxlint.json"],
  "dependencies": { "@umber-style/eslint-plugin": "^0.28.0" }
}`
// endregion: library-package

// region: library-plugin
const libraryPlugin = `// index.js
import { createPlugin } from '@umber-style/eslint-plugin'

export default createPlugin({ name: 'gild', sources: ['@gild-ui/**'] })`
// endregion: library-plugin

// region: library-preset
const libraryPreset = `// write-oxlint.js
import { writeFileSync } from 'node:fs'
import gild from './index.js'

const preset = {
  jsPlugins: [{ name: 'gild', specifier: '@gild-ui/eslint-plugin' }],
  rules: gild.configs.recommended.rules,
}
writeFileSync(new URL('oxlint.json', import.meta.url), JSON.stringify(preset, null, 2))`
// endregion: library-preset

// region: library-user-eslint
const libraryUserEslint = `// eslint.config.js
import gild from '@gild-ui/eslint-plugin'

export default [gild.configs.recommended]`
// endregion: library-user-eslint

// region: library-user-oxlint
const libraryUserOxlint = `{
  "extends": ["./node_modules/@gild-ui/eslint-plugin/oxlint.json"]
}`
// endregion: library-user-oxlint

const linter = new Linter()
const languageOptions = {
  ecmaVersion: 'latest',
  sourceType: 'module',
  parserOptions: { ecmaFeatures: { jsx: true } },
} as const

/** The messages of a file linted with the plugin's config, and the file after the fixes. */
const run = (code: string, config: Linter.Config) => {
  const flat = [{ languageOptions }, config]
  return {
    messages: linter.verify(code, flat, { filename: 'example.js' }),
    fixed: linter.verifyAndFix(code, flat, { filename: 'example.js' }).output,
  }
}

describe('the examples of each rule', () => {
  for (const [name, { invalid, valid }] of Object.entries(examples)) {
    it(`${name}: reports the first and leaves the second alone, with the config that has it`, () => {
      const config = plugin.configs[STRICT_ONLY.includes(name) ? 'strict' : 'recommended']
      const reported = run(invalid, config).messages
      expect(reported.length).toBeGreaterThan(0)
      expect(new Set(reported.map((message) => message.ruleId))).toEqual(
        new Set([`umber-style/${name}`])
      )
      expect(run(valid, config).messages).toEqual([])
    })
  }

  it('configure-in-own-file: the module that the second imports is not reported either', () => {
    expect(run(setupModule, plugin.configs.recommended).messages).toEqual([])
  })

  it('prefer-unit-helpers: the fix of the first is the second', () => {
    const example = examples['prefer-unit-helpers']!
    expect(run(example.invalid, plugin.configs.recommended).fixed).toBe(example.valid)
  })

  it('no-deprecated-imports: the fix of the first is the second', () => {
    const example = examples['no-deprecated-imports']!
    expect(run(example.invalid, plugin.configs.recommended).fixed).toBe(example.valid)
  })

  it('hybrid-transform: the fix of the first adds the directive, and the .value stays to be read', () => {
    const example = examples['hybrid-transform']!
    const { fixed, messages } = run(example.invalid, plugin.configs.recommended)
    expect(fixed).toContain("{\n    'worklet';\n    return source.value * 2")
    expect(messages.map((message) => message.messageId)).toEqual(['missingWorklet', 'noValue'])
  })

  it('no-token-arithmetic: the suggestion of the first is the second', () => {
    const example = examples['no-token-arithmetic']!
    const [message] = run(example.invalid, plugin.configs.recommended).messages
    const fix = message!.suggestions![0]!.fix
    // the suggestion adds the import and writes the call: both edits are one fix on the range
    expect(
      example.invalid.slice(0, fix.range[0]) + fix.text + example.invalid.slice(fix.range[1])
    ).toBe(example.valid)
  })

  it('no-bare-theme-length: each number has a suggestion that writes the helper', () => {
    const example = examples['no-bare-theme-length']!
    const messages = run(example.invalid, plugin.configs.recommended).messages
    expect(messages.map((message) => message.suggestions?.length)).toEqual([1, 1, 1])
  })

  it('only strict has prefer-style-value and no-inline-style, and recommended leaves them alone', () => {
    for (const name of STRICT_ONLY) {
      const { invalid } = examples[name]!
      expect(run(invalid, plugin.configs.recommended).messages).toEqual([])
    }
  })
})

/** What is in the brackets after `key: ` of an example, read as JSON with single quotes. */
const listOf = (example: string, key: string): string[] =>
  JSON.parse(
    (new RegExp(`${key}: (\\[[^\\]]*\\])`).exec(example) as RegExpExecArray)[1]!.replace(/'/g, '"')
  )

describe('the settings and the options', () => {
  const motion =
    "import { transition } from '@gild-ui/react/motion'\ntransition({ property: 'height' })"
  const local =
    "import { transition } from './engine/styleEngine'\ntransition({ property: 'height' })"
  const withSettings = (code: string, sources: string[]) =>
    linter.verify(
      code,
      [
        { languageOptions },
        plugin.configs.recommended,
        { settings: { 'umber-style': { sources } } },
      ],
      { filename: 'example.js' }
    )

  it('sources: the ESLint and the oxlint examples list the same modules, and the rules read them', () => {
    const listed = listOf(eslintSources, 'sources')
    const oxlint = JSON.parse(oxlintSources) as {
      settings: { 'umber-style': { sources: string[] } }
    }
    expect(oxlint.settings['umber-style'].sources).toEqual(listed)
    expect(withSettings(motion, listed).map((message) => message.ruleId)).toEqual([
      'umber-style/no-layout-animation',
    ])
    expect(withSettings(motion, [])).toEqual([])
  })

  it('sources: a glob lists a local module of the page', () => {
    const listed = listOf(eslintLocalSource, 'sources')
    expect(withSettings(local, listed)).toHaveLength(1)
    expect(withSettings(local, [])).toEqual([])
  })

  it('realParts: the part of the example is not reported, and another is', () => {
    const listed = listOf(eslintRealParts, 'realParts')
    const code = (part: string) =>
      `import { styled } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ padding: theme.${part}.fast * 2 }))`
    const run = (part: string, realParts: string[]) =>
      linter.verify(
        code(part),
        [
          { languageOptions },
          plugin.configs.recommended,
          { settings: { 'umber-style': { realParts } } },
        ],
        { filename: 'example.js' }
      )
    expect(run(listed[0]!, listed)).toEqual([])
    expect(run(listed[0]!, [])).toHaveLength(1)
    expect(run('space', listed)).toHaveLength(1)
  })

  it('allow: the property of the example is not reported, and another is', () => {
    const allow = listOf(eslintAllow, 'allow')
    const config = [
      { languageOptions },
      plugin.configs.recommended,
      { rules: { 'umber-style/no-layout-animation': ['error', { allow }] } },
    ] as Linter.Config[]
    const code =
      "import { transition } from 'umber-style/react'\ntransition({ property: 'height, top' })"
    expect(linter.verify(code, config).map((message) => message.message)).toEqual([
      expect.stringContaining('Animating top '),
    ])
    expect(eslintAllow).toContain("'umber-style/no-layout-animation': ['error'")
  })

  it('a zero duration is left alone, and a duration is not', () => {
    const instant =
      "import { transition } from '@umber-style/motion'\ntransition({ property: 'height', duration: 0 })"
    const config = [{ languageOptions }, plugin.configs.recommended]
    expect(linter.verify(instant, config)).toEqual([])
    expect(linter.verify(instant.replace('0 }', '200 }'), config)).toHaveLength(1)
  })
})

describe('a plugin for a library', () => {
  const name = /name: '([^']*)'/.exec(libraryPlugin)![1]!
  const made = createPlugin({ name, sources: listOf(libraryPlugin, 'sources') })

  it('reports an import of the library, and of UmberStyle, with the config its users name', () => {
    expect(libraryUserEslint).toContain(`export default [${name}.configs.recommended]`)
    for (const source of ['@gild-ui/react', '@gild-ui/react/motion', 'umber-style/react']) {
      const code = `import { transition } from '${source}'\ntransition({ property: 'height' })`
      const messages = linter.verify(code, [{ languageOptions }, made.configs.recommended])
      expect(messages.map((message) => message.ruleId)).toEqual([`${name}/no-layout-animation`])
    }
  })

  it('publishes the package that its preset names, with the preset that its users extend', () => {
    const published = JSON.parse(libraryPackage) as {
      name: string
      exports: Record<string, string>
      dependencies: Record<string, string>
    }
    expect(libraryPreset).toContain(`name: '${name}', specifier: '${published.name}'`)
    expect(published.dependencies).toEqual({ [pkg.name]: `^${pkg.version}` })
    const [path] = (JSON.parse(libraryUserOxlint) as { extends: string[] }).extends
    expect(path).toBe(`./node_modules/${published.name}/oxlint.json`)
    expect(published.exports).toHaveProperty(['./oxlint.json'], './oxlint.json')
  })
})

describe('the set-up examples', () => {
  it('turns every rule of the page on in strict, and the same but two in recommended', () => {
    expect(Object.keys(examples).sort()).toEqual(Object.keys(plugin.rules).sort())
    const recommended = Object.keys(plugin.configs.recommended.rules!)
    const strict = Object.keys(plugin.configs.strict.rules!)
    expect(strict.sort()).toEqual(
      Object.keys(examples)
        .map((name) => `umber-style/${name}`)
        .sort()
    )
    expect(strict.filter((rule) => !recommended.includes(rule)).sort()).toEqual(
      STRICT_ONLY.map((name) => `umber-style/${name}`).sort()
    )
  })

  it('has the recommended config of the readme example, and the strict config by the same name', () => {
    expect(readmeExamples).toContain('export default [umberStyle.configs.recommended]')
    expect(eslintStrict).toContain('export default [umberStyle.configs.strict]')
    expect(plugin.configs.strict.plugins).toEqual({ 'umber-style': plugin })
  })

  it('turns a rule off by its name under umber-style', () => {
    const slide = examples['no-layout-animation']!.invalid
    const off = { rules: { 'umber-style/no-layout-animation': 'off' } } as const
    expect(eslintOff).toContain("'umber-style/no-layout-animation': 'off'")
    const flat = [{ languageOptions }, plugin.configs.recommended, off]
    expect(linter.verify(slide, flat, { filename: 'example.js' })).toEqual([])
  })

  it('has an oxlint preset by path, and the two rules of strict added by hand', () => {
    const preset = JSON.parse(oxlintPreset) as { extends: string[] }
    const strict = JSON.parse(oxlintStrict) as { extends: string[]; rules: Record<string, string> }
    expect(preset.extends).toEqual(strict.extends)
    expect(readmeExamples).toContain(`'${preset.extends[0]}'`)
    expect(strict.rules).toEqual(
      Object.fromEntries(STRICT_ONLY.map((name) => [`umber-style/${name}`, 'error']))
    )
  })
})

describe('the grid track examples of docs/motion.md', () => {
  const motionPage = readFileSync(
    fileURLToPath(new URL('../../../docs/motion.md', import.meta.url)),
    'utf8'
  )
  const section = motionPage.split('## A size that pushes content\n')[1]!.split('\n## ')[0]!
  // The section has other examples too: those of the grid tracks are the ones that name a track.
  const examplesOfTracks = [...section.matchAll(/^```tsx\n([\s\S]*?)^```$/gm)].filter(([, body]) =>
    body!.includes('grid-template-')
  )
  // The page leaves imports out, and the rules only read what is imported from UmberStyle. The last
  // example is the source shared by the web and React Native.
  const files = examplesOfTracks.map(([, body]) => {
    const styled = body!.includes('useLayoutTransition(')
      ? "import { styled } from '@umber-style/react-hybrid'\nimport { useLayoutTransition } from '@umber-style/motion/react-hybrid'"
      : "import { styled } from '@umber-style/react'"
    // The linter here reads JavaScript: the types of the props are cut.
    const code = body!.replace(/\}: \{ \w+: boolean \}/g, '}')
    return `${styled}\nimport { transition, transitions } from '@umber-style/motion'\n${code}`
  })
  const config = plugin.configs.strict

  it('are a push sidebar, a collapse and both in one source, and no rule reports them', () => {
    expect(files).toHaveLength(3)
    for (const code of files) expect(run(code, config).messages).toEqual([])
  })

  it('are read by the rule: a transition of a size in their place is reported', () => {
    for (const code of files) {
      const changed = code.replace(/property: 'grid-template-\w+'/, "property: 'width'")
      expect(run(changed, config).messages.map((message) => message.messageId)).toEqual([
        'layoutAnimation',
      ])
    }
  })
})

describe('docs/linting.md and rules.docs.md', () => {
  // The TypeScript and text fences of the page of the rules are its API: reference.docs.test.ts has its examples.
  const fences = [
    ...page.matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm),
    ...rulesPage.matchAll(/^```(js|jsx)\n([\s\S]*?)^```$/gm),
  ].map(([, language, body]) => ({
    language: language!,
    body: body!.trim(),
  }))
  const known = new Set([
    ...Object.values(examples).flatMap(({ invalid, valid }) => [invalid, valid]),
    setupModule,
    eslintStrict,
    eslintOff,
    oxlintPreset,
    oxlintStrict,
    eslintSources,
    oxlintSources,
    eslintLocalSource,
    eslintRealParts,
    eslintAllow,
    libraryPackage,
    libraryPlugin,
    libraryPreset,
    libraryUserEslint,
    libraryUserOxlint,
    "// eslint.config.js\nimport umberStyle from '@umber-style/eslint-plugin'\n\nexport default [umberStyle.configs.recommended]",
  ])

  it('has no example but the ones this file runs', () => {
    const code = fences.filter(({ language }) => language !== 'sh')
    expect(code.length).toBeGreaterThan(0)
    expect(code.filter(({ body }) => !known.has(body)).map(({ body }) => body)).toEqual([])
  })

  it('shows every example of this file', () => {
    const shown = new Set(fences.map(({ body }) => body))
    expect([...known].filter((body) => !shown.has(body))).toEqual([])
  })

  it('has a section for each rule, by its exact name, which is the link of the rule', () => {
    for (const [name, rule] of Object.entries(plugin.rules)) {
      expect(page).toMatch(new RegExp(`^### \`${name}\`$`, 'm'))
      expect(rule.meta?.docs?.url).toMatch(/docs\/linting\.md#/)
      expect(rule.meta?.docs?.url?.endsWith(`#${name}`)).toBe(true)
    }
  })

  it('ends with Limits', () => {
    const headings = [...page.matchAll(/^## .+$/gm)].map(([heading]) => heading)
    expect(headings.at(-1)).toBe('## Limits')
  })
})
