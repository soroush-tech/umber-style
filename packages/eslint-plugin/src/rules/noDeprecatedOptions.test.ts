import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noDeprecatedOptions } from './noDeprecatedOptions'

const tester = new RuleTester({
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
})

const react = "import { createStyle, configure } from 'umber-style/react'\n"
const lengthKeys =
  'lengthKeys is deprecated and goes in 1.0; write lengths with px() and rem() and remove the option.'
const timeKeys =
  'timeKeys is deprecated and goes in 1.0; write durations with ms() and remove the option.'

tester.run('no-deprecated-options', noDeprecatedOptions, {
  valid: [
    `${react}createStyle(theme, {})`,
    `${react}createStyle(theme, { remBase: 10 })`,
    `${react}configure({ serverTheme: theme, remBase: 10 })`,
    `${react}configure()`,
    `${react}configure(options)`,
    `${react}createStyle()`,
    `${react}createStyle(theme, ...rest)`,
    `${react}createStyle(theme, { ...rest, [key]: 1 })`,
    // the first argument of createStyle is the theme, and the options of configure are the first
    `${react}createStyle({ lengthKeys: ['space'] })`,
    `${react}configure(a, { lengthKeys: ['space'] })`,
    // other functions, and other packages
    "import { defineTheme } from 'umber-style/react'\ndefineTheme(theme, { lengthKeys: ['space'] })",
    "import { toString } from 'umber-style/react'\ntoString(theme, { lengthKeys: ['space'] })",
    "import { createStyle } from 'other'\ncreateStyle(theme, { lengthKeys: ['space'] })",
    "function createStyle() {}\ncreateStyle(theme, { lengthKeys: ['space'] })",
    "createStyle(theme, { lengthKeys: ['space'] })",
    `${react}const lengthKeys = ['space']\ncreateStyle(theme, { other: lengthKeys })`,
  ],
  invalid: [
    {
      name: 'lengthKeys of createStyle',
      code: `${react}createStyle(theme, { lengthKeys: ['space'] })`,
      errors: [{ message: lengthKeys, line: 2, column: 22 }],
    },
    {
      name: 'timeKeys of createStyle',
      code: `${react}createStyle(theme, { timeKeys: ['duration'] })`,
      errors: [{ message: timeKeys, line: 2, column: 22 }],
    },
    {
      name: 'both, in configure, with a string key',
      code: `${react}configure({ 'lengthKeys': [], timeKeys: [] })`,
      errors: [{ messageId: 'deprecatedLengthKeys' }, { messageId: 'deprecatedTimeKeys' }],
    },
    {
      name: 'a renamed import, a namespace, and options in a const (reported once)',
      code: "import { createStyle as cs } from '@umber-style/core'\nimport * as U from '@umber-style/core'\nconst options = { lengthKeys: [] }\ncs(theme, options)\nU.createStyle(theme, options)\nU.configure(options)",
      errors: [{ messageId: 'deprecatedLengthKeys', line: 3 }],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noDeprecatedOptions.meta?.docs?.url).toBe(`${DOCS_URL}#no-deprecated-options`)
})
