import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noEmInNativeSheet } from './noEmInNativeSheet'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const native =
  "import { StyleSheet, css, useStyle, apply, styled, em, multiply, createStyle } from '@umber-style/react-native'\n"
const hybrid = "import { StyleSheet, css, em } from 'umber-style/react-hybrid'\n"
const error = { messageId: 'emInSheet' }
const listed = { 'umber-style': { sources: ['@gild-ui/*'] } }

tester.run('no-em-in-native-sheet', noEmInNativeSheet, {
  valid: [
    // a web entry takes an em in a sheet
    "import { StyleSheet, css, em } from 'umber-style/react'\nStyleSheet.create({ a: { letterSpacing: em(1) } })\ncss({ letterSpacing: '1em' })",
    "import { css, em } from '@umber-style/css'\ncss({ letterSpacing: em(1) })",
    // not from UmberStyle
    "import { StyleSheet } from 'react-native'\nStyleSheet.create({ a: { letterSpacing: '1em' } })",
    // a styled component resolves an em
    `${native}styled('Text')({ letterSpacing: em(1) })`,
    `${native}createStyle({ tight: em(-0.05) })`,
    `${native}const theme = { tight: em(-0.05) }\ncreateStyle(theme)`,
    `${native}const box = styled('Text')({ letterSpacing: em(1) })\ncss(box)`,
    // other units, and text that only ends in em
    `${native}css({ a: '1rem', b: '1 em', c: 'item', d: 2, e: 'calc(1em + 2px)' })`,
    `${native}css\`padding: 1rem; @media (min-width: 30em) { margin: 0; }\``,
    // the web part is left out on React Native
    `${hybrid}css({ web: { letterSpacing: em(1) }, native: { letterSpacing: 1 } })`,
    // a const that no sheet takes, one that takes itself, and a let
    `${native}const tight = em(1)`,
    `${native}const loop = () => loop(em(1))`,
    `${native}let tight = em(1)\ncss({ letterSpacing: tight })`,
    // the name of a sheet call, not its argument
    `${native}em(1)\ncss()`,
    // a module of the setting that is not named for React Native
    {
      code: "import { css } from '@gild-ui/react'\ncss({ letterSpacing: '1em' })",
      settings: listed,
    },
  ],
  invalid: [
    { code: `${native}StyleSheet.create({ a: { letterSpacing: em(-0.05) } })`, errors: [error] },
    { code: `${native}StyleSheet.create({ a: { letterSpacing: '-.05em' } })`, errors: [error] },
    {
      code: `${native}StyleSheet.create((theme) => ({ a: { margin: em(1), padding: theme.p } }))`,
      errors: [error],
    },
    { code: `${native}css({ margin: multiply(em(1), 2) }, [{ width: '2EM' }])`, errors: 2 },
    { code: `${native}useStyle({ a: { margin: em(1) } })`, errors: [error] },
    { code: `${native}apply({ margin: '1em' })`, errors: [error] },
    { code: `${native}css\`letter-spacing: -0.05em; margin: 0\``, errors: [error] },
    { code: `${native}css\`margin: \${em(1)}; padding: 1em\``, errors: 2 },
    { code: `${hybrid}css({ native: { letterSpacing: em(1) } })`, errors: [error] },
    {
      name: 'a const of the file, given to a sheet',
      code: `${native}const tight = em(-0.05)\nconst card = { letterSpacing: tight, margin: '1em' }\ncss(card)`,
      errors: 2,
    },
    {
      code: `${native}const wide = '1em'\nStyleSheet.create({ a: { margin: wide } })`,
      errors: [error],
    },
    {
      name: 'a namespace import, and the native entry of the umbrella',
      code: "import * as U from 'umber-style/react-native'\nU.StyleSheet.create({ a: { margin: U.em(1) } })",
      errors: [error],
    },
    {
      name: 'an em helper of the core in a sheet of the binding',
      code: "import { css } from '@umber-style/react-native'\nimport { em } from '@umber-style/core'\ncss({ margin: em(1) })",
      errors: [error],
    },
    {
      code: "import { css } from '@gild-ui/react-native'\ncss({ letterSpacing: '1em' })",
      settings: listed,
      errors: [error],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noEmInNativeSheet.meta?.docs?.url).toBe(`${DOCS_URL}#no-em-in-native-sheet`)
})

tester.run('no-em-in-native-sheet, the package of each platform', noEmInNativeSheet, {
  valid: ["import { css } from 'react-umber'\ncss({ letterSpacing: '1em' })"],
  invalid: ['react-native-umber', 'react-hybrid-umber', '@umber-style/react-hybrid'].map(
    (source) => ({
      code: `import { css } from '${source}'\ncss({ letterSpacing: '1em' })`,
      errors: [{ messageId: 'emInSheet' }],
    })
  ),
})
