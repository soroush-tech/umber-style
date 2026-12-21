import { Linter } from 'eslint'
import plugin from './index'

// The `sources` setting: the rules see an import from a listed module as they see one from
// `@umber-style/*`. Each rule that reads an import is run on a file whose only import is from `@gild-ui/react`.

const linter = new Linter()
const languageOptions = {
  ecmaVersion: 'latest',
  sourceType: 'module',
  parserOptions: { ecmaFeatures: { jsx: true } },
} as const

/** The rule ids reported for a file linted with one rule and the given settings. */
function lint(rule: string, code: string, settings: Record<string, unknown>, filename = 'a.js') {
  const config = [
    {
      languageOptions,
      plugins: { 'umber-style': plugin },
      rules: { [`umber-style/${rule}`]: 'error' },
      settings,
    },
  ] as Linter.Config[]
  return linter.verify(code, config, { filename }).map((message) => message.ruleId)
}

const listed = { 'umber-style': { sources: ['@gild-ui/react', '@gild-ui/react/motion'] } }

/** One file for each rule that reads an import: it reports through `@gild-ui/react`, and only when listed. */
const cases: Record<string, string> = {
  'prefer-unit-helpers':
    "import { createStyle } from '@gild-ui/react'\ncreateStyle({ space: ['4px'] })",
  'no-bare-theme-length':
    "import { createStyle } from '@gild-ui/react'\ncreateStyle({ space: [4] })",
  'no-deprecated-options':
    "import { createStyle } from '@gild-ui/react'\ncreateStyle({}, { lengthKeys: ['space'] })",
  'no-styled-in-render':
    "import { styled } from '@gild-ui/react'\nfunction Card() {\n  const Box = styled('div')({})\n  return <Box />\n}",
  'no-live-value-on-plain-element':
    "import { css, useStyleValue } from '@gild-ui/react'\nfunction S() {\n  const [width] = useStyleValue(10)\n  return <div className={css({ width })} />\n}",
  'no-layout-animation':
    "import { keyframes } from '@gild-ui/react'\nkeyframes({ from: { left: 0 }, to: { left: 1 } })",
  'no-token-arithmetic':
    "import { styled } from '@gild-ui/react'\nstyled('div')(({ theme }) => ({ padding: theme.space[1] * 2 }))",
  'prefer-style-value':
    "import { styled } from '@gild-ui/react'\nconst Box = styled('div')({})\nfunction A({ width }) {\n  return <Box style={{ width }} />\n}",
}

describe('the sources setting, in each rule that reads an import', () => {
  it.each(Object.entries(cases))(
    '%s: reports through a listed package, and not otherwise',
    (rule, code) => {
      const ids = lint(rule, code, listed)
      expect(ids.length).toBeGreaterThan(0)
      expect(new Set(ids)).toEqual(new Set([`umber-style/${rule}`]))
      expect(lint(rule, code, {})).toEqual([])
    }
  )

  it('prefer-unit-helpers: the fix merges into the import of the listed module', () => {
    const config = [
      {
        languageOptions,
        plugins: { 'umber-style': plugin },
        rules: { 'umber-style/prefer-unit-helpers': 'error' },
        settings: listed,
      },
    ] as Linter.Config[]
    expect(linter.verifyAndFix(cases['prefer-unit-helpers']!, config).output).toBe(
      "import { createStyle, px } from '@gild-ui/react'\ncreateStyle({ space: [px(4)] })"
    )
  })

  it('no-deprecated-imports keeps its own table: a listed source is not a deprecated entry', () => {
    const code = "import { StyleRegistry } from '@gild-ui/react/next'"
    expect(
      lint('no-deprecated-imports', code, { 'umber-style': { sources: ['@gild-ui/react/next'] } })
    ).toEqual([])
  })
})

describe('what a source can be', () => {
  const code = "import { keyframes } from 'SOURCE'\nkeyframes({ from: { left: 0 } })"
  const reported = (source: string, sources: unknown) =>
    lint('no-layout-animation', code.replace('SOURCE', source), { 'umber-style': { sources } })
      .length

  it('is a package or a subpath, exactly as written', () => {
    expect(reported('@gild-ui/react/motion', ['@gild-ui/react/motion'])).toBe(1)
    expect(reported('@gild-ui/react/motion', ['@gild-ui/react'])).toBe(0)
    expect(reported('@gild-ui/react-extra', ['@gild-ui/react'])).toBe(0)
  })

  it('is a relative specifier, as written in the import', () => {
    expect(reported('./engine/styleEngine', ['./engine/styleEngine'])).toBe(1)
    expect(reported('../engine/styleEngine', ['./engine/styleEngine'])).toBe(0)
  })

  it('is a glob: * inside a segment, ** across segments', () => {
    expect(reported('@gild-ui/react', ['@gild-ui/*'])).toBe(1)
    expect(reported('@gild-ui/react/motion', ['@gild-ui/*'])).toBe(0)
    expect(reported('@gild-ui/react/motion', ['@gild-ui/**'])).toBe(1)
    expect(reported('./engine/styleEngine', ['**/engine/styleEngine'])).toBe(1)
    expect(reported('../../engine/styleEngine', ['**/engine/styleEngine'])).toBe(1)
    expect(reported('engine/styleEngine', ['**/engine/styleEngine'])).toBe(1)
    expect(reported('./engine/styleEngine.js', ['**/engine/styleEngine'])).toBe(0)
    expect(reported('./other/styleEngine', ['**/engine/styleEngine'])).toBe(0)
    expect(reported('./engine/styleEngine.ts', ['./engine/*.ts'])).toBe(1)
    expect(reported('./engine/styleEngine.ts', ['./engine/*.t+'])).toBe(0)
  })

  it.each([
    ['not an array', '@gild-ui/react'],
    ['an object', { 0: '@gild-ui/react' }],
    ['undefined', undefined],
  ])('ignores a setting that is %s', (_name, sources) => {
    expect(reported('@gild-ui/react', sources)).toBe(0)
  })

  it('ignores an entry that is not a string, and keeps the others', () => {
    expect(reported('@gild-ui/react', [1, null, '@gild-ui/react'])).toBe(1)
  })

  it('ignores a setting of the wrong shape: no object, or no settings at all', () => {
    expect(
      lint('no-layout-animation', code.replace('SOURCE', '@gild-ui/react'), { 'umber-style': 'x' })
    ).toEqual([])
    expect(
      lint('no-layout-animation', code.replace('SOURCE', 'umber-style/react'), {})
    ).toHaveLength(1)
  })
})
