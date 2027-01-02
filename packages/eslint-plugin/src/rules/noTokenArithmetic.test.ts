import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noTokenArithmetic } from './noTokenArithmetic'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const head =
  "import { styled, StyleSheet, keyframes, globalStyles, css } from 'umber-style/react'\n"
const only = "import { styled } from 'umber-style/react'\n"
const message = (token: string, operator: string, result: string, helper: string) =>
  `${token} is a CSS variable in a style function on the web, so \`${operator}\` on it gives ${result}; use ${helper}(), which takes a token on both platforms.`
const nan = (token: string, operator: string, helper: string) =>
  message(token, operator, 'NaN', helper)
const call = (text: string) => ({ messageId: 'useHelper', data: { call: text } })

/** A style function that returns `expression`, in the object form of `styled`. */
const style = (expression: string) =>
  `${only}styled('div')(({ theme }) => ({ padding: ${expression} }))`

tester.run('no-token-arithmetic', noTokenArithmetic, {
  valid: [
    // the theme of a hook is the real one: numbers
    `import { useTheme } from 'umber-style/react'\nfunction C() { const theme = useTheme(); return theme.space[1] * 2 }`,
    // a function that no UmberStyle call takes
    `${head}function f({ theme }) { return theme.space[1] * 2 }`,
    `${head}const f = ({ theme }) => theme.space[1] * 2`,
    `${head}foo(({ theme }) => theme.space[1] * 2)`,
    `${head}(({ theme }) => theme.space[1] * 2)()`,
    `${head}(({ theme }) => theme.space[1] * 2)\`a\``,
    // a call of another package, a plain css(), a template of css or keyframes
    "import { styled } from 'other'\nstyled('div')(({ theme }) => theme.space[1] * 2)",
    `${head}css(({ theme }) => theme.space[1] * 2)`,
    `${head}css\`width: \${({ theme }) => theme.space[1] * 2}\``,
    `${head}keyframes\`from { width: \${(theme) => theme.space[1] * 2} }\``,
    `${head}foo.styled('div')(({ theme }) => theme.space[1] * 2)`,
    // text next to a token is joined, not computed
    style("theme.palette.a + 'x'"),
    style('theme.space[1] + theme.space[2]'),
    style('theme.space[1] + x'),
    style('x + theme.space[1]'),
    // no token: a number, a name of the props, a call, another object
    style('4 * 2'),
    style('tone * 2'),
    style('Math.PI * 2'),
    style('foo.bar * 2'),
    style('getTheme().space * 2'),
    style('this.space * 2'),
    // a token read by a function, or compared
    style('theme.space.at(1)'),
    style('theme.space[1] > 2'),
    style('theme.space[1] ** 2'),
    style('+theme.space[1]'),
    style('!theme.space[1]'),
    style('-x'),
    // the parts that keep real values, and the length of a list
    style('theme.breakpoints.md * 2'),
    style('theme.components.button.height / 2'),
    style('theme.space.length - 1'),
    // a part listed in the realParts setting keeps its real values too
    {
      name: 'a part of the realParts setting',
      code: style('theme.transitions.fast * 2'),
      settings: { 'umber-style': { realParts: ['transitions'] } },
    },
    {
      name: 'a non-string entry is dropped, the others are kept',
      code: style('theme.transitions.fast * 2'),
      settings: { 'umber-style': { realParts: [1, 'transitions'] } },
    },
    // the theme itself, no token
    style('theme * 2'),
    // props that are not the theme
    `${only}styled('div')((props) => props.other.x * 2)`,
    `${only}styled('div')((props) => props.theme * 2)`,
    `${only}styled('div')((props) => props.tone * 2)`,
    // a function with no parameter, or one that is not a name or an object
    `${only}styled('div')(() => 1 * 2)`,
    `${only}styled('div')(([a]) => a.x * 2)`,
    `${only}styled('div')(({ tone, ...rest }) => tone.x * rest.y)`,
    `${only}styled('div')(({ [key]: t }) => t.x * 2)`,
    // an inner function has its own theme
    `${only}styled('div')(({ theme }) => { const g = (theme) => theme.space * 2; return g })`,
    // the function of a sheet that names no theme
    `${head}StyleSheet.create(() => ({ a: { width: 2 * 2 } }))`,
    // a style that is not a function
    `${head}StyleSheet.create({ a: { width: 4 * 2 } })`,
  ],
  invalid: [
    {
      name: 'tokens made with em(), s(), deg() and turn() are tokens as px() ones are',
      code: "import { createStyle, em, s, deg, turn } from 'umber-style/react'\nconst { styled } = createStyle({ a: em(1), b: s(1), c: deg(1), d: turn(1) })\nimport { styled as box } from 'umber-style/react'\nbox('div')(({ theme }) => [theme.a * 2, theme.b * 2, theme.c * 2, theme.d * 2])",
      errors: 4,
    },
    ...[
      ['no setting', {}],
      ['no entry for the part', { 'umber-style': { realParts: ['other'] } }],
      ['a setting that is not an array', { 'umber-style': { realParts: 'transitions' } }],
      ['a setting of the wrong shape', { 'umber-style': 'transitions' }],
    ].map(([name, settings]) => ({
      name: `a part that is not listed is reported: ${name as string}`,
      code: style('theme.transitions.fast * 2'),
      settings: settings as Record<string, unknown>,
      errors: [
        {
          message: nan('theme.transitions.fast', '*', 'multiply'),
          suggestions: [
            {
              ...call('multiply(theme.transitions.fast, 2)'),
              output:
                "import { styled, multiply } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ padding: multiply(theme.transitions.fast, 2) }))",
            },
          ],
        },
      ],
    })),
    {
      name: 'a token times a number: a suggestion that adds the import',
      code: style('theme.space[1] * 2'),
      errors: [
        {
          message: nan('theme.space[1]', '*', 'multiply'),
          line: 2,
          column: 42,
          suggestions: [
            {
              ...call('multiply(theme.space[1], 2)'),
              output:
                "import { styled, multiply } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ padding: multiply(theme.space[1], 2) }))",
            },
          ],
        },
      ],
    },
    {
      name: 'a number times a token: the token goes first',
      code: style('2 * theme.space[1]'),
      errors: [
        {
          message: nan('theme.space[1]', '*', 'multiply'),
          suggestions: [
            {
              ...call('multiply(theme.space[1], 2)'),
              output:
                "import { styled, multiply } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ padding: multiply(theme.space[1], 2) }))",
            },
          ],
        },
      ],
    },
    {
      name: 'a token times a token: no helper takes a token as the factor',
      code: style('theme.space[1] * theme.space[2]'),
      errors: [{ message: nan('theme.space[1]', '*', 'multiply') }],
    },
    {
      name: 'a token divided by a number',
      code: style('theme.radii.md / 2'),
      errors: [
        {
          message: nan('theme.radii.md', '/', 'divide'),
          suggestions: [
            {
              ...call('divide(theme.radii.md, 2)'),
              output:
                "import { styled, divide } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ padding: divide(theme.radii.md, 2) }))",
            },
          ],
        },
      ],
    },
    {
      name: 'a number divided by a token, and a token by a token: no divisor can be a token',
      code: `${only}styled('div')(({ theme }) => ({ a: 2 / theme.radii.md, b: theme.space[1] / theme.space[2] }))`,
      errors: [
        { message: nan('theme.radii.md', '/', 'divide') },
        { message: nan('theme.space[1]', '/', 'divide') },
      ],
    },
    {
      name: 'a token minus a token, a number, and a number minus a token',
      code: `${only}styled('div')(({ theme }) => ({ a: theme.space[1] - theme.space[2], b: theme.space[1] - 2, c: 4 - theme.space[1] }))`,
      errors: [
        {
          message: nan('theme.space[1]', '-', 'subtract'),
          suggestions: [
            {
              ...call('subtract(theme.space[1], theme.space[2])'),
              output:
                "import { styled, subtract } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ a: subtract(theme.space[1], theme.space[2]), b: theme.space[1] - 2, c: 4 - theme.space[1] }))",
            },
          ],
        },
        {
          message: nan('theme.space[1]', '-', 'subtract'),
          suggestions: [
            {
              ...call('subtract(theme.space[1], 2)'),
              output:
                "import { styled, subtract } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ a: theme.space[1] - theme.space[2], b: subtract(theme.space[1], 2), c: 4 - theme.space[1] }))",
            },
          ],
        },
        {
          message: nan('theme.space[1]', '-', 'subtract'),
          suggestions: [
            {
              ...call('subtract(4, theme.space[1])'),
              output:
                "import { styled, subtract } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ a: theme.space[1] - theme.space[2], b: theme.space[1] - 2, c: subtract(4, theme.space[1]) }))",
            },
          ],
        },
      ],
    },
    {
      name: 'a token plus a number, and a number plus a token: text, not a length',
      code: `${only}styled('div')(({ theme }) => ({ a: theme.space[1] + 2, b: 2 + theme.space[1] }))`,
      errors: [
        {
          message: message('theme.space[1]', '+', 'text, not a length', 'add'),
          suggestions: [
            {
              ...call('add(theme.space[1], 2)'),
              output:
                "import { styled, add } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ a: add(theme.space[1], 2), b: 2 + theme.space[1] }))",
            },
          ],
        },
        {
          message: message('theme.space[1]', '+', 'text, not a length', 'add'),
          suggestions: [
            {
              ...call('add(2, theme.space[1])'),
              output:
                "import { styled, add } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ a: theme.space[1] + 2, b: add(2, theme.space[1]) }))",
            },
          ],
        },
      ],
    },
    {
      name: 'a template of the calculation and px alone: the whole template is replaced',
      code: style('`${theme.space[1] * 2}px`'),
      errors: [
        {
          message: nan('theme.space[1]', '*', 'multiply'),
          suggestions: [
            {
              ...call('multiply(theme.space[1], 2)'),
              output: style('multiply(theme.space[1], 2)').replace(
                '{ styled }',
                '{ styled, multiply }'
              ),
            },
          ],
        },
      ],
    },
    {
      name: 'a template whose text does not touch the calculation: the call in its place',
      code: style('`0 ${-theme.space[1]} 1px`'),
      errors: [
        {
          message: nan('theme.space[1]', '-', 'negate'),
          suggestions: [
            {
              ...call('negate(theme.space[1])'),
              output: style('`0 ${negate(theme.space[1])} 1px`').replace(
                '{ styled }',
                '{ styled, negate }'
              ),
            },
          ],
        },
      ],
    },
    ...[
      style('`0 ${theme.space[1] * 2}px`'),
      style('`${theme.space[1] * 2}rem`'),
      style('`-${theme.space[1] * 2}`'),
      style('`${tone ? theme.space[1] * 2 : 4}px`'),
      `${only}styled('div')\`padding: \${({ theme }) => theme.space[1] * 2}px;\``,
      `${only}styled('div')\`\${({ theme }) => theme.space[1] * 2}px\``,
    ].map((code) => ({
      name: `text that touches the calculation: no suggestion (${code.slice(only.length)})`,
      code,
      errors: [{ message: nan('theme.space[1]', '*', 'multiply'), suggestions: [] }],
    })),
    {
      name: 'a remainder: no helper does it, so no suggestion',
      code: style('theme.space[1] % 2'),
      errors: [
        {
          message:
            'theme.space[1] is a CSS variable in a style function on the web, so % on it gives NaN; the helpers (add, subtract, multiply, divide, negate) have no remainder.',
        },
      ],
    },
    {
      name: 'a negative token',
      code: style('-theme.space[2]'),
      errors: [
        {
          message: nan('theme.space[2]', '-', 'negate'),
          suggestions: [
            {
              ...call('negate(theme.space[2])'),
              output:
                "import { styled, negate } from 'umber-style/react'\nstyled('div')(({ theme }) => ({ padding: negate(theme.space[2]) }))",
            },
          ],
        },
      ],
    },
    {
      name: 'only the arithmetic on the token is reported, not the sum around it',
      code: style('theme.space[1] * 2 + 4'),
      errors: [{ message: nan('theme.space[1]', '*', 'multiply'), suggestions: 1 }],
    },
    {
      name: 'a computed key: a name, a string, or a name that is not known',
      code: `${only}styled('div')(({ theme }) => ({ a: theme.space[i] * 2, b: theme['space'][1] * 2, c: theme[key] * 2 }))`,
      errors: [
        { message: nan('theme.space[i]', '*', 'multiply'), suggestions: 1 },
        { message: nan("theme['space'][1]", '*', 'multiply'), suggestions: 1 },
        { message: nan('theme[key]', '*', 'multiply'), suggestions: 1 },
      ],
    },
    {
      name: 'the theme as a member of the props, and as a renamed or defaulted name of the props',
      code: `${only}styled('div')((props) => props.theme.space[1] * 2)\nstyled('div')(({ theme: t }) => t.space[1] * 2)\nstyled('div')(({ theme = {} }) => theme.space[1] * 2)\nstyled('div')(({ theme: { space } }) => space[1] * 2)`,
      errors: [
        { message: nan('props.theme.space[1]', '*', 'multiply'), line: 2, suggestions: 1 },
        { message: nan('t.space[1]', '*', 'multiply'), line: 3, suggestions: 1 },
        { message: nan('theme.space[1]', '*', 'multiply'), line: 4, suggestions: 1 },
        { message: nan('space[1]', '*', 'multiply'), line: 5, suggestions: 1 },
      ],
    },
    {
      name: 'a function expression, and a function in a template of styled',
      code: `${only}styled('div')(function ({ theme }) { return { a: theme.space[1] * 2 } })\nstyled.div\`padding: \${({ theme }) => theme.space[1] * 2}px;\``,
      errors: [
        { message: nan('theme.space[1]', '*', 'multiply'), line: 2, suggestions: 1 },
        { message: nan('theme.space[1]', '*', 'multiply'), line: 3, suggestions: [] },
      ],
    },
    {
      name: 'a function inside a style object, a list, a choice and a logical expression',
      code: `${only}styled('div')({ a: ({ theme }) => theme.space[1] * 2, b: [({ theme }) => theme.space[1] * 2], c: ok ? ({ theme }) => theme.space[1] * 2 : null, d: ok && (({ theme }) => theme.space[1] * 2) })`,
      errors: [
        { message: nan('theme.space[1]', '*', 'multiply'), suggestions: 1 },
        { message: nan('theme.space[1]', '*', 'multiply'), suggestions: 1 },
        { message: nan('theme.space[1]', '*', 'multiply'), suggestions: 1 },
        { message: nan('theme.space[1]', '*', 'multiply'), suggestions: 1 },
      ],
    },
    {
      name: 'a styled component made on another, with a template',
      code: `${only}styled(Box)\`width: \${({ theme }) => theme.sizes.md / 2}px;\``,
      errors: [{ message: nan('theme.sizes.md', '/', 'divide'), suggestions: [] }],
    },
    {
      name: 'the function of a sheet: the theme, a destructured part, a default, the rest',
      code: `${head}StyleSheet.create((theme) => ({ a: { margin: theme.space[1] * 2 } }))\nStyleSheet.create(({ space, ...rest }) => ({ a: { margin: space[1] * 2, padding: rest.radii.md * 2 } }))\nStyleSheet.create((theme = base) => ({ a: { margin: theme.space[1] * 2 } }))`,
      errors: [
        { message: nan('theme.space[1]', '*', 'multiply'), line: 2, suggestions: 1 },
        { message: nan('space[1]', '*', 'multiply'), line: 3, suggestions: 1 },
        { message: nan('rest.radii.md', '*', 'multiply'), line: 3, suggestions: 1 },
        { message: nan('theme.space[1]', '*', 'multiply'), line: 4, suggestions: 1 },
      ],
    },
    {
      name: 'keyframes and globalStyles',
      code: `${head}keyframes((theme) => ({ to: { width: theme.sizes.md * 2 } }))\nglobalStyles((theme) => ({ body: { margin: -theme.space[1] } }))`,
      errors: [
        { message: nan('theme.sizes.md', '*', 'multiply'), line: 2, suggestions: 1 },
        { message: nan('theme.space[1]', '-', 'negate'), line: 3, suggestions: 1 },
      ],
    },
    {
      name: 'the API through a namespace import: the helper is read from the namespace',
      code: "import * as U from 'umber-style/react'\nU.StyleSheet.create((theme) => ({ a: { margin: theme.space[1] * 2 } }))\nU.styled.div(({ theme }) => theme.space[1] / 2)",
      errors: [
        {
          message: nan('theme.space[1]', '*', 'multiply'),
          suggestions: [
            {
              ...call('multiply(theme.space[1], 2)'),
              output:
                "import * as U from 'umber-style/react'\nU.StyleSheet.create((theme) => ({ a: { margin: U.multiply(theme.space[1], 2) } }))\nU.styled.div(({ theme }) => theme.space[1] / 2)",
            },
          ],
        },
        { message: nan('theme.space[1]', '/', 'divide'), suggestions: 1 },
      ],
    },
    {
      name: 'a helper the file already imports is used under its name, and the import is not changed',
      code: "import { styled as s, multiply as m } from 'umber-style/react'\ns('div')(({ theme }) => ({ padding: theme.space[1] * 2 }))",
      errors: [
        {
          message: nan('theme.space[1]', '*', 'multiply'),
          suggestions: [
            {
              ...call('multiply(theme.space[1], 2)'),
              output:
                "import { styled as s, multiply as m } from 'umber-style/react'\ns('div')(({ theme }) => ({ padding: m(theme.space[1], 2) }))",
            },
          ],
        },
      ],
    },
    {
      name: 'a name of the file that is not the helper: reported with no suggestion',
      code: `${only}const multiply = 1\nstyled('div')(({ theme }) => theme.space[1] * 2)`,
      errors: [{ message: nan('theme.space[1]', '*', 'multiply') }],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noTokenArithmetic.meta?.docs?.url).toBe(`${DOCS_URL}#no-token-arithmetic`)
})
