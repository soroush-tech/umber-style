import { Linter, RuleTester } from 'eslint'
import plugin, { createPlugin } from './index'
import pkg from '../package.json'

const sources = ['@gild-ui/**']
const gild = createPlugin({ name: 'gild', sources })
const languageOptions = { ecmaVersion: 'latest', sourceType: 'module' } as const

new RuleTester({ languageOptions }).run(
  'gild/no-layout-animation',
  gild.rules['no-layout-animation']!,
  {
    valid: [
      "import { keyframes } from 'other'\nkeyframes({ from: { left: 0 } })",
      "import { keyframes } from '@gild-ui/react'\nkeyframes({ from: { opacity: 0 } })",
    ],
    invalid: [
      {
        code: "import { keyframes } from '@gild-ui/react/motion'\nkeyframes({ from: { left: 0 } })",
        errors: [{ messageId: 'layoutAnimation' }],
      },
      {
        code: "import { keyframes } from 'umber-style/react'\nkeyframes({ from: { left: 0 } })",
        errors: [{ messageId: 'layoutAnimation' }],
      },
      {
        // The settings of a config add to the built-in sources.
        code: "import { keyframes } from './engine'\nkeyframes({ from: { left: 0 } })",
        settings: { 'umber-style': { sources: ['./engine'] } },
        errors: [{ messageId: 'layoutAnimation' }],
      },
    ],
  }
)

const linter = new Linter()
const both =
  "import { keyframes } from '@gild-ui/react'\nimport { transition } from '@umber-style/motion'\n" +
  "keyframes({ from: { left: 0 } })\ntransition({ property: 'width' })"
const ids = (code: string, config: Linter.Config) =>
  linter.verify(code, [{ languageOptions }, config]).map((message) => message.ruleId)

describe('createPlugin', () => {
  it('names the plugin and its configs after the name', () => {
    expect(gild.meta).toEqual({ name: 'gild', version: pkg.version })
    for (const name of ['recommended', 'strict'] as const) {
      expect(gild.configs[name].name).toBe(`gild/${name}`)
      expect(gild.configs[name].plugins).toEqual({ gild })
    }
  })

  it('has the rules of the default plugin, in the same configs, under its name', () => {
    expect(Object.keys(gild.rules)).toEqual(Object.keys(plugin.rules))
    for (const [name, rule] of Object.entries(gild.rules)) {
      expect(rule.meta).toBe(plugin.rules[name]!.meta)
    }
    for (const name of ['recommended', 'strict'] as const) {
      const renamed = Object.keys(plugin.configs[name].rules!).map((id) =>
        id.replace('umber-style/', 'gild/')
      )
      expect(Object.keys(gild.configs[name].rules!)).toEqual(renamed)
    }
  })

  it('covers a file that imports from the library and from UmberStyle, alone', () => {
    expect(ids(both, gild.configs.recommended)).toEqual([
      'gild/no-layout-animation',
      'gild/no-layout-animation',
    ])
  })

  it('fixes through the import of the library', () => {
    const code = "import { createStyle } from '@gild-ui/react'\ncreateStyle({ space: ['4px'] })"
    expect(linter.verifyAndFix(code, [{ languageOptions }, gild.configs.recommended]).output).toBe(
      "import { createStyle, px } from '@gild-ui/react'\ncreateStyle({ space: [px(4)] })"
    )
  })

  it('keeps the realParts of the settings', () => {
    const code =
      "import { styled } from '@gild-ui/react'\nstyled('div')(({ theme }) => ({ padding: theme.transitions.fast * 2 }))"
    const realParts = { settings: { 'umber-style': { realParts: ['transitions'] } } }
    expect(ids(code, gild.configs.recommended)).toEqual(['gild/no-token-arithmetic'])
    expect(linter.verify(code, [{ languageOptions }, gild.configs.recommended, realParts])).toEqual(
      []
    )
  })

  it('does not change with the list it was given, nor the default plugin', () => {
    const list = ['@gild-ui/react']
    const made = createPlugin({ name: 'gild', sources: list })
    list.length = 0
    const code = "import { keyframes } from '@gild-ui/react'\nkeyframes({ from: { left: 0 } })"
    expect(ids(code, made.configs.recommended)).toEqual(['gild/no-layout-animation'])
    expect(ids(code, plugin.configs.recommended)).toEqual([])
  })
})
