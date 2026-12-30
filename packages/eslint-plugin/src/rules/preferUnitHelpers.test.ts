import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { preferUnitHelpers } from './preferUnitHelpers'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const react = "import { createStyle } from 'umber-style/react'\n"
const emMessage = (text: string, call: string) =>
  `'${text}' is a length written as text in a theme; write ${call}, which is the same text on the web, and which a styled component on React Native reads against the font size.`
const message = (text: string, call: string) =>
  `'${text}' is a length or a duration written as text in a theme; write ${call}, which is the same text on the web and a number on React Native.`

tester.run('prefer-unit-helpers', preferUnitHelpers, {
  valid: [
    // the core has no createTheme: a function of that name is not a theme
    "import { createTheme } from '@umber-style/core'\ncreateTheme({ a: '4px' })",
    // not from UmberStyle
    "import { createStyle } from 'other'\ncreateStyle({ space: ['4px'] })",
    "import { createStyle } from 'umber-styles'\ncreateStyle({ space: ['4px'] })",
    "function createStyle() {}\ncreateStyle({ space: ['4px'] })",
    "const { createStyle } = require('umber-style/react')\ncreateStyle({ space: ['4px'] })",
    "import createStyle from 'umber-style/react'\ncreateStyle({ space: ['4px'] })",
    "import * as U from 'umber-style/react'\nU({ space: ['4px'] })",
    "import * as U from 'umber-style/react'\nU['createStyle']({ space: ['4px'] })",
    "import * as U from 'umber-style/react'\nU.a.createStyle({ space: ['4px'] })",
    "import * as U from 'umber-style/react'\nU().createStyle({ space: ['4px'] })",
    "import { createStyle } from 'umber-style/react'\ncreateStyle.use({ space: ['4px'] })",
    "import * as U from 'other'\nU.createStyle({ space: ['4px'] })",
    "const U = {}\nU.createStyle({ space: ['4px'] })",
    "unknown({ space: ['4px'] })",
    // not a theme: strings elsewhere
    `${react}const gap = '4px'\ncreateStyle({})\nexport const style = { padding: '4px' }`,
    `${react}createStyle({}, { remBase: '16px' })`,
    `${react}createStyle()`,
    // a theme with no text to write
    `import { createStyle, px, ms } from 'umber-style/react'\ncreateStyle({ space: [px(4)], motion: { duration: { fast: ms(150) } } })`,
    `${react}createStyle({ a: '100%', b: '1vh', c: '4 px', d: 'calc(1px)', e: '4', f: 'px', g: '1.5.2rem', h: 'auto', i: 4, j: \`4px\`, k: true, l: null })`,
    // angles are text on both platforms, not a length or a duration
    `${react}createStyle({ a: '45deg', b: '0.25turn' })`,
    // what is not entered
    `${react}const base = {}\ncreateStyle({ ...base, space: [, ...base] })`,
    `${react}createStyle({ size: () => '4px', big: -'4px', other: +4 })`,
    `${react}createStyle({ [key]: 1 })`,
    // a theme that cannot be followed
    `${react}let theme = { space: ['4px'] }\ncreateStyle(theme)`,
    `${react}const { theme } = source\ncreateStyle(theme)`,
    `${react}const theme = other\ncreateStyle(theme)`,
    `${react}function f(theme) { return createStyle(theme) }`,
    `${react}createStyle(getTheme())`,
    // configure
    "import { configure } from 'umber-style/react'\nconfigure({ other: { space: ['4px'] } })",
    "import { configure } from 'umber-style/react'\nconfigure({ serverTheme: other, ...rest })",
    "import { configure } from 'umber-style/react'\nconfigure()",
    "import { configure } from 'umber-style/react'\nconfigure(options)",
    // a function that takes no theme
    "import { styled } from 'umber-style/react'\nstyled('div')({ padding: '4px' })",
    // JSX
    'import { ThemeProvider } from \'umber-style/react\'\nconst a = <ThemeProvider theme="light" />',
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <ThemeProvider {...props} theme />",
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <ThemeProvider other={{ space: ['4px'] }} />",
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <ThemeProvider themes={themes} />",
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <ThemeProvider themes={{ ...themes }} />",
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <ThemeProvider xlink:theme={{ space: ['4px'] }} />",
    "import { ThemeProvider } from 'other'\nconst a = <ThemeProvider theme={{ space: ['4px'] }} />",
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <Other theme={{ space: ['4px'] }} />",
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <x:ThemeProvider theme={{ space: ['4px'] }} />",
    "import { ThemeProvider } from 'umber-style/react'\nconst a = <div theme={{ space: ['4px'] }} />",
    "import * as U from 'umber-style/react'\nconst a = <U.Other theme={{ space: ['4px'] }} />",
    "import * as U from 'umber-style/react'\nconst a = <U theme={{ space: ['4px'] }} />",
  ],
  invalid: [
    {
      name: 'a length in px, with the import merged, and the message',
      code: `${react}createStyle({ space: ['4px'] })`,
      output:
        "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ space: [px(4)] })",
      errors: [{ message: message('4px', 'px(4)'), line: 2, column: 23 }],
    },
    {
      name: 'a length in rem, and a duration in ms',
      code: `${react}createStyle({ sizes: { a: '1.5rem' } })`,
      output:
        "import { createStyle, rem } from 'umber-style/react'\ncreateStyle({ sizes: { a: rem(1.5) } })",
      errors: [{ message: message('1.5rem', 'rem(1.5)') }],
    },
    {
      code: `${react}createStyle({ motion: { duration: { fast: '150ms' } } })`,
      output:
        "import { createStyle, ms } from 'umber-style/react'\ncreateStyle({ motion: { duration: { fast: ms(150) } } })",
      errors: [{ message: message('150ms', 'ms(150)') }],
    },
    {
      name: 'a duration in seconds stays in seconds',
      code: `${react}createStyle({ d: '2.02s' })`,
      output: "import { createStyle, s } from 'umber-style/react'\ncreateStyle({ d: s(2.02) })",
      errors: [{ message: message('2.02s', 's(2.02)') }],
    },
    {
      code: `${react}createStyle({ d: '2020ms' })`,
      output: "import { createStyle, ms } from 'umber-style/react'\ncreateStyle({ d: ms(2020) })",
      errors: [{ message: message('2020ms', 'ms(2020)') }],
    },
    {
      name: 'a length in em',
      code: `${react}createStyle({ letterSpacings: { tight: '-0.05em' } })`,
      output:
        "import { createStyle, em } from 'umber-style/react'\ncreateStyle({ letterSpacings: { tight: em(-0.05) } })",
      errors: [{ message: emMessage('-0.05em', 'em(-0.05)') }],
    },
    {
      name: 'no fix where s is another binding',
      code: `${react}const s = 1\ncreateStyle({ d: '1s' })`,
      output: null,
      errors: [{ message: message('1s', 's(1)') }],
    },
    {
      name: 'a negative number and a number with no leading digit',
      code: `${react}createStyle({ a: '-0.5px' })`,
      output: "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ a: px(-0.5) })",
      errors: [{ message: message('-0.5px', 'px(-0.5)') }],
    },
    {
      code: `${react}createStyle({ a: '.5rem' })`,
      output: "import { createStyle, rem } from 'umber-style/react'\ncreateStyle({ a: rem(0.5) })",
      errors: [{ message: message('.5rem', 'rem(0.5)') }],
    },
    {
      code: `${react}createStyle({ a: '4.0px' })`,
      output: "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ a: px(4) })",
      errors: [{ message: message('4.0px', 'px(4)') }],
    },
    {
      code: `${react}createStyle({ a: '0px' })`,
      output: "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ a: px(0) })",
      errors: [{ message: message('0px', 'px(0)') }],
    },
    {
      name: 'string keys, nested arrays and objects',
      code: `${react}createStyle({ 'a': { b: [['4px']] } })`,
      output:
        "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ 'a': { b: [[px(4)]] } })",
      errors: [{ message: message('4px', 'px(4)') }],
    },
    {
      name: 'a computed key is not a name, the value is still a theme value',
      code: `${react}createStyle({ [key]: '4px' })`,
      output: "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ [key]: px(4) })",
      errors: [{ message: message('4px', 'px(4)') }],
    },
    {
      name: 'the import is merged into the last name of a long import',
      code: "import { createStyle, ThemeProvider } from 'umber-style/react'\ncreateStyle({ a: '4px' })",
      output:
        "import { createStyle, ThemeProvider, px } from 'umber-style/react'\ncreateStyle({ a: px(4) })",
      errors: 1,
    },
    {
      name: 'nothing is added when the file has the helper, and its name here is used',
      code: "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ a: '4px' })",
      output: "import { createStyle, px } from 'umber-style/react'\ncreateStyle({ a: px(4) })",
      errors: 1,
    },
    {
      code: "import { createStyle, px as pixels } from 'umber-style/react'\ncreateStyle({ a: '4px' })",
      output:
        "import { createStyle, px as pixels } from 'umber-style/react'\ncreateStyle({ a: pixels(4) })",
      errors: 1,
    },
    {
      name: 'the helper of another UmberStyle package is used',
      code: "import { createStyle } from 'umber-style/react'\nimport { px } from '@umber-style/core'\nimport { rem as r } from 'other'\ncreateStyle({ a: '4px' })",
      output:
        "import { createStyle } from 'umber-style/react'\nimport { px } from '@umber-style/core'\nimport { rem as r } from 'other'\ncreateStyle({ a: px(4) })",
      errors: 1,
    },
    {
      name: 'the name of the helper is not a name an UmberStyle import has',
      code: "import { createStyle } from 'umber-style/react'\nimport { rem as px } from 'other'\ncreateStyle({ a: '4px' })",
      output: null,
      errors: [{ message: message('4px', 'px(4)') }],
    },
    {
      code: `${react}const px = 1\ncreateStyle({ a: '4px' })`,
      output: null,
      errors: 1,
    },
    {
      name: 'a namespace import reads the helper from the namespace',
      code: "import * as U from 'umber-style/react'\nU.createStyle({ a: '4px' })",
      output: "import * as U from 'umber-style/react'\nU.createStyle({ a: U.px(4) })",
      errors: 1,
    },
    {
      name: 'a renamed import and a string name',
      code: "import { createStyle as cs } from 'umber-style/react'\ncs({ a: '4px' })",
      output: "import { createStyle as cs, px } from 'umber-style/react'\ncs({ a: px(4) })",
      errors: 1,
    },
    {
      code: "import { 'createStyle' as cs } from 'umber-style/react'\ncs({ a: '4px' })",
      output: "import { 'createStyle' as cs, px } from 'umber-style/react'\ncs({ a: px(4) })",
      errors: 1,
    },
    {
      name: 'the packages of the scope, and the other functions that take a theme',
      code: "import { defineTheme } from '@umber-style/core'\ndefineTheme({ a: '4px' })",
      output: "import { defineTheme, px } from '@umber-style/core'\ndefineTheme({ a: px(4) })",
      errors: 1,
    },
    {
      name: 'a theme in a const of the file, at the const',
      code: `${react}const theme = { a: '4px' }\nconst style = createStyle(theme)`,
      output:
        "import { createStyle, px } from 'umber-style/react'\nconst theme = { a: px(4) }\nconst style = createStyle(theme)",
      errors: [{ messageId: 'preferHelper', line: 2 }],
    },
    {
      name: 'a theme given to two functions is reported once',
      code: "import { createStyle, defineTheme } from 'umber-style/react'\nconst theme = { a: '4px' }\ncreateStyle(theme)\ndefineTheme(theme)",
      output:
        "import { createStyle, defineTheme, px } from 'umber-style/react'\nconst theme = { a: px(4) }\ncreateStyle(theme)\ndefineTheme(theme)",
      errors: 1,
    },
    {
      name: 'configure: serverTheme, and theme',
      code: "import { configure } from 'umber-style/react'\nconfigure({ serverTheme: { a: '4px' } })",
      output:
        "import { configure, px } from 'umber-style/react'\nconfigure({ serverTheme: { a: px(4) } })",
      errors: 1,
    },
    {
      code: "import { configure } from 'umber-style/react'\nconst options = { theme: { a: '4px' } }\nconfigure(options)",
      output:
        "import { configure, px } from 'umber-style/react'\nconst options = { theme: { a: px(4) } }\nconfigure(options)",
      errors: 1,
    },
    {
      name: 'ThemeProvider: theme, and themes with objects and consts',
      code: "import { ThemeProvider } from 'umber-style/react'\nconst a = <ThemeProvider theme={{ a: '4px' }} />",
      output:
        "import { ThemeProvider, px } from 'umber-style/react'\nconst a = <ThemeProvider theme={{ a: px(4) }} />",
      errors: 1,
    },
    {
      code: "import { ThemeProvider } from 'umber-style/react'\nconst dark = { a: '4px' }\nconst a = <ThemeProvider themes={{ light: { a: '8px' }, dark }} />",
      output:
        "import { ThemeProvider, px } from 'umber-style/react'\nconst dark = { a: px(4) }\nconst a = <ThemeProvider themes={{ light: { a: '8px' }, dark }} />",
      errors: 2,
    },
    {
      code: "import { ThemeProvider } from 'umber-style/react'\nconst themes = { dark: { a: '4px' } }\nconst a = <ThemeProvider themes={themes} />",
      output:
        "import { ThemeProvider, px } from 'umber-style/react'\nconst themes = { dark: { a: px(4) } }\nconst a = <ThemeProvider themes={themes} />",
      errors: 1,
    },
    {
      name: 'a ThemeProvider through a namespace',
      code: "import * as U from 'umber-style/react'\nconst a = <U.ThemeProvider theme={{ a: '4px' }} />",
      output:
        "import * as U from 'umber-style/react'\nconst a = <U.ThemeProvider theme={{ a: U.px(4) }} />",
      errors: 1,
    },
    {
      name: 'fixes that do not overlap are all applied in one pass (the helper is imported)',
      code: "import { createStyle, px, rem } from 'umber-style/react'\ncreateStyle({ a: '4px', b: '2rem' })",
      output:
        "import { createStyle, px, rem } from 'umber-style/react'\ncreateStyle({ a: px(4), b: rem(2) })",
      errors: 2,
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(preferUnitHelpers.meta?.docs?.url).toBe(`${DOCS_URL}#prefer-unit-helpers`)
})
