import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noBareThemeLength } from './noBareThemeLength'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const react = "import { createStyle } from 'umber-style/react'\n"
const length = (value: string) =>
  `The number ${value} under a length key of a theme has no unit, and the engine stops giving it px in 1.0; write px(${value}) or rem(${value}).`
const duration = (value: string) =>
  `The number ${value} under motion.duration has no unit, and the engine stops giving it ms in 1.0; write ms(${value}).`

tester.run('no-bare-theme-length', noBareThemeLength, {
  valid: [
    // 0 is the same with or without a unit
    `${react}createStyle({ space: [0, 0, -0], motion: { duration: 0 } })`,
    // with a helper, or text
    `import { createStyle, px, ms } from 'umber-style/react'\ncreateStyle({ space: [px(4)], radii: { sm: px(2) }, motion: { duration: { fast: ms(150) } } })`,
    `${react}createStyle({ space: ['4px', 'auto'], sizes: { full: '100%' } })`,
    // keys that are not lengths
    `${react}createStyle({ lineHeights: [1.5], opacity: { half: 0.5 }, zIndices: [10], palette: { a: 4 }, 4: 4 })`,
    `${react}createStyle({ motion: { easing: 5, duration: {} }, other: { space: [4], motion: { duration: 150 } } })`,
    `${react}createStyle({ motion: [150], [key]: 4, ...other })`,
    // a number that is not a plain number
    `${react}createStyle({ space: [4n, +4, -'4', true, null, -x, \`4\`, () => 4, f(4)] })`,
    // not from UmberStyle, or not a theme
    "import { createStyle } from 'other'\ncreateStyle({ space: [4] })",
    `${react}const space = [4]\ncreateStyle({}, { space: [4] })`,
    "import { styled } from 'umber-style/react'\nstyled('div')({ space: [4] })",
    `${react}const theme = other\nlet t = { space: [4] }\ncreateStyle(theme, t)`,
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <ThemeProvider theme={{ space: [px(4)] }} />",
  ],
  invalid: [
    {
      name: 'a bare number under a length key, with a suggestion that adds the import',
      code: `${react}createStyle({ space: [0, 4] })`,
      errors: [
        {
          message: length('4'),
          line: 2,
          column: 26,
          suggestions: [
            {
              messageId: 'wrapHelper',
              data: { call: 'px(4)' },
              output:
                "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ space: [0, px(4)] })",
            },
          ],
        },
      ],
    },
    {
      name: 'every default length key, at any depth',
      code: `${react}createStyle({ sizes: { icon: { small: 16 } }, radii: [2], fontSizes: [12], borderWidths: { thin: 1 } })`,
      errors: [
        {
          messageId: 'bareLength',
          data: { value: '16' },
          suggestions: [
            {
              messageId: 'wrapHelper',
              data: { call: 'px(16)' },
              output:
                "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ sizes: { icon: { small: px(16) } }, radii: [2], fontSizes: [12], borderWidths: { thin: 1 } })",
            },
          ],
        },
        { messageId: 'bareLength', data: { value: '2' }, suggestions: 1 },
        { messageId: 'bareLength', data: { value: '12' }, suggestions: 1 },
        { messageId: 'bareLength', data: { value: '1' }, suggestions: 1 },
      ],
    },
    {
      name: 'a negative number is written with its sign',
      code: `${react}createStyle({ space: [-4], 'radii': { [k]: 1.5 } })`,
      errors: [
        {
          message: length('-4'),
          suggestions: [
            {
              messageId: 'wrapHelper',
              data: { call: 'px(-4)' },
              output:
                "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ space: [px(-4)], 'radii': { [k]: 1.5 } })",
            },
          ],
        },
        { message: length('1.5'), suggestions: 1 },
      ],
    },
    {
      name: 'a bare number under motion.duration is milliseconds',
      code: `${react}createStyle({ motion: { duration: { fast: 150 } } })`,
      errors: [
        {
          message: duration('150'),
          suggestions: [
            {
              messageId: 'wrapHelper',
              data: { call: 'ms(150)' },
              output:
                "import { createStyle, ms } from 'umber-style/react'\ncreateStyle({ motion: { duration: { fast: ms(150) } } })",
            },
          ],
        },
      ],
    },
    {
      code: `${react}createStyle({ motion: { duration: [100, 0, 200] } })`,
      errors: [
        { messageId: 'bareDuration', data: { value: '100' }, suggestions: 1 },
        { messageId: 'bareDuration', data: { value: '200' }, suggestions: 1 },
      ],
    },
    {
      name: 'the helper is already imported, under any name',
      code: "import { createStyle, px as pixels } from 'umber-style/react'\ncreateStyle({ space: [4] })",
      errors: [
        {
          messageId: 'bareLength',
          suggestions: [
            {
              messageId: 'wrapHelper',
              data: { call: 'px(4)' },
              output:
                "import { createStyle, px as pixels } from 'umber-style/react'\ncreateStyle({ space: [pixels(4)] })",
            },
          ],
        },
      ],
    },
    {
      name: 'a namespace import',
      code: "import * as U from 'umber-style/react'\nU.createStyle({ space: [4] })",
      errors: [
        {
          messageId: 'bareLength',
          suggestions: [
            {
              messageId: 'wrapHelper',
              data: { call: 'px(4)' },
              output: "import * as U from 'umber-style/react'\nU.createStyle({ space: [U.px(4)] })",
            },
          ],
        },
      ],
    },
    {
      name: 'no suggestion where the name of the helper is taken',
      code: `${react}const px = 1\ncreateStyle({ space: [4] })`,
      errors: [{ messageId: 'bareLength', suggestions: [] }],
    },
    {
      name: 'the APIs that take a theme: defineTheme, a const, configure and ThemeProvider',
      code: "import { defineTheme, configure, ThemeProvider } from 'umber-style/react'\nconst theme = { space: [4] }\ndefineTheme(theme)\nconfigure({ serverTheme: { sizes: [5] } })\nconst a = <ThemeProvider theme={{ radii: [6] }} />",
      errors: [
        { messageId: 'bareLength', data: { value: '4' }, line: 2, suggestions: 1 },
        { messageId: 'bareLength', data: { value: '5' }, line: 4, suggestions: 1 },
        { messageId: 'bareLength', data: { value: '6' }, line: 5, suggestions: 1 },
      ],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noBareThemeLength.meta?.docs?.url).toBe(`${DOCS_URL}#no-bare-theme-length`)
})
