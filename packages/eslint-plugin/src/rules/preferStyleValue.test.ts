import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { preferStyleValue } from './preferStyleValue'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const react =
  "import { styled, useStyleValue } from 'umber-style/react'\nconst Box = styled('div')({})\n"
const message = (property: string) =>
  `${property} is given a value from props or state, so each value makes a class of its own; for a number or a percentage that changes often, hold it in useStyleValue, which writes the class once and changes a variable.`

tester.run('prefer-style-value', preferStyleValue, {
  valid: [
    // constants: a literal, a module name, an import, a literal in the component, a function
    `${react}const SIZE = 4\nfunction A() { return <Box style={{ width: 10, height: SIZE, color: 'red' }} /> }`,
    `${react}import { gap } from './tokens'\nfunction A() { return <Box style={{ gap }} /> }`,
    `${react}function A() { const size = 4; return <Box style={{ width: size, height: \`\${size}px\` }} /> }`,
    `${react}function A() { const f = () => 1; function g() {} return <Box style={{ a: f }} /> }`,
    // the fix itself: a live value
    `${react}function A() { const [left] = useStyleValue(10); return <Box style={{ left }} /> }`,
    // a call, a function of the theme, a spread, a computed key, no value from outside
    `${react}function A(props) { return <Box style={{ width: props.get(), height: (t) => t.x, ...props.style, [props.k]: 1 }} /> }`,
    // not a styled component of this file: a plain element, a component of another file, a member, a let of a call
    `function A(props) { return <div style={{ width: props.width }} /> }`,
    `${react}import { Other } from './other'\nfunction A(props) { return <Other style={{ width: props.width }} /> }`,
    `${react}function A(props) { return <X.Box style={{ width: props.width }} /> }`,
    `${react}const Plain = other('div')\nfunction A(props) { return <Plain style={{ width: props.width }} /> }`,
    `${react}let Late = styled('div')({})\nfunction A(props) { return <Late style={{ width: props.width }} /> }`,
    `${react}function A(props) { return <Box className="a" {...props} style={props.style} /> }`,
    `${react}function A(props) { return <Box style="x" /> }`,
    `${react}function A(props) { return <Box other={{ width: props.width }} /> }`,
    `${react}function A(props) { return <Box style={props.style} /> }`,
    // another package
    "import { styled } from 'other'\nconst Box = styled('div')({})\nfunction A(props) { return <Box style={{ width: props.width }} /> }",
    // a value that is not a name: a literal, a call, a conditional
    `${react}function A(props) { return <Box style={{ a: 1, b: f(props.x), c: props.ok ? 1 : 2 }} /> }`,
    `${react}function A(props) { return <Box style={{ a: \`\${1}px\`, b: 1 + 2 }} /> }`,
  ],
  invalid: [
    {
      name: 'a prop, in a member, a destructured name and a state value',
      code: `${react}function A(props) {\n  const { depth } = props\n  const [x, setX] = useState(0)\n  return <Box style={{ width: props.width, height: depth, left: x }} />\n}`,
      errors: [
        { message: message('width'), line: 6 },
        { message: message('height'), line: 6 },
        { message: message('left'), line: 6 },
      ],
    },
    {
      name: 'a parameter in a callback, a template and a sum',
      code: `${react}const list = items.map((item) => <Box style={{ width: \`\${item.w}px\`, height: item.h + 4, 'top': item.t }} />)`,
      errors: [
        { message: message('width') },
        { message: message('height') },
        { message: message('top') },
      ],
    },
    {
      name: 'a styled component made as a member, a template, a namespace and a const of the file',
      code: "import { styled } from 'umber-style/react'\nimport * as U from '@umber-style/core'\nconst A = styled.div({})\nconst B = styled('div')`a: b;`\nconst C = U.styled(A)({})\nfunction X(p) { return <><A style={{ a: p.a }} /><B style={{ b: p.b }} /><C style={{ c: p.c }} /></> }",
      errors: [
        { messageId: 'preferStyleValue' },
        { messageId: 'preferStyleValue' },
        { messageId: 'preferStyleValue' },
      ],
    },
    {
      name: 'a let that is set, and a computed key',
      code: `${react}function A(p) { let w; w = p.x; return <Box style={{ width: w, [p.k]: p.v }} /> }`,
      errors: [{ message: message('width') }, { message: message('A property') }],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(preferStyleValue.meta?.docs?.url).toBe(`${DOCS_URL}#prefer-style-value`)
})
