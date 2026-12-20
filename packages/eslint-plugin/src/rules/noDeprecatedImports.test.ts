import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noDeprecatedImports } from './noDeprecatedImports'

const tester = new RuleTester({
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
})

const message =
  '@umber-style/react/next is deprecated and removed in 1.0; import from @umber-style/next instead.'

tester.run('no-deprecated-imports', noDeprecatedImports, {
  valid: [
    "import { StyleRegistry } from '@umber-style/next'",
    "import { styled } from '@umber-style/react'",
    // the umbrella's subpath is not deprecated
    "import { StyleRegistry } from 'umber-style/react/next'",
    "export { a } from 'other'",
    "export * from 'other'",
    'export const a = 1',
    "import('other')",
    'import(name)',
    'import(`@umber-style/react/next`)',
    "import('@umber-style/react/next-extra')",
    "import('toString')",
  ],
  invalid: [
    {
      name: 'an import',
      code: "import { UmberCache } from '@umber-style/react/next'",
      output: "import { UmberCache } from '@umber-style/next'",
      errors: [{ message, line: 1, column: 28 }],
    },
    {
      name: 'a side-effect import, in double quotes (the quote is kept)',
      code: 'import "@umber-style/react/next"',
      output: 'import "@umber-style/next"',
      errors: [{ message }],
    },
    {
      name: 'a named re-export',
      code: "export { UmberCache } from '@umber-style/react/next'",
      output: "export { UmberCache } from '@umber-style/next'",
      errors: [{ message }],
    },
    {
      name: 'a re-export of all',
      code: "export * from '@umber-style/react/next'",
      output: "export * from '@umber-style/next'",
      errors: [{ message }],
    },
    {
      name: 'a dynamic import',
      code: "const next = import('@umber-style/react/next')",
      output: "const next = import('@umber-style/next')",
      errors: [{ message, line: 1, column: 21 }],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noDeprecatedImports.meta?.docs?.url).toBe(`${DOCS_URL}#no-deprecated-imports`)
})
