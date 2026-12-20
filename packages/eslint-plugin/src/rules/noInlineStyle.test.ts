import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noInlineStyle } from './noInlineStyle'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const message = (tag: string) =>
  `A style attribute on <${tag}> is an inline style; write the style as a styled component or a sheet entry, which the engine turns into a class.`

tester.run('no-inline-style', noInlineStyle, {
  valid: [
    // a plain element with no style
    'const a = <div className="a" id="b" />',
    'const a = <div {...props} />',
    // a component: a styled component takes style as the engine's API
    'const a = <Box style={{ width }} />',
    'const a = <Box style={styles.box} />',
    'const a = <Box.Inner style={{ width }} />',
    'const a = <ui.box style={{ width }} />',
    // a namespaced attribute is not style
    'const a = <svg xlink:href="#a" />',
    // an attribute that only has style in its name
    'const a = <div styles={x} data-style="a" />',
  ],
  invalid: [
    {
      name: 'a style object on a div',
      code: 'const a = <div style={{ width: 1 }} />',
      errors: [{ message: message('div'), line: 1, column: 16 }],
    },
    {
      name: 'a name as the value, on a span, among other attributes',
      code: 'const a = <span className="a" style={x} id="b">text</span>',
      errors: [{ message: message('span'), line: 1, column: 31 }],
    },
    {
      name: 'a string value, and a self-closing svg element',
      code: 'const a = <svg style="fill: red" />',
      errors: [{ message: message('svg') }],
    },
    {
      name: 'a plain name as the value',
      code: 'const a = <p style={x} />',
      errors: [{ messageId: 'inlineStyle', data: { tag: 'p' } }],
    },
  ],
})

describe('no-inline-style', () => {
  it('links to its section of the docs', () => {
    expect(noInlineStyle.meta?.docs?.url).toBe(`${DOCS_URL}#no-inline-style`)
  })
})
