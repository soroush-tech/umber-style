import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noStyledInRender } from './noStyledInRender'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const react = "import { styled, css, keyframes, StyleSheet } from 'umber-style/react'\n"
const message = (name: string) =>
  `${name} inside a component or a hook makes a new component or class on each render; move it to module scope (or into useMemo).`

tester.run('no-styled-in-render', noStyledInRender, {
  valid: [
    // module scope
    `${react}const Box = styled('div')({ padding: 4 })\nconst c = css({ a: 1 })\nconst k = keyframes({ from: {}, to: {} })\nconst s = StyleSheet.create({ a: {} })`,
    `${react}const Box = styled.div\`color: red;\`\nfunction App() { return <Box /> }`,
    // a function that is neither a component nor a hook
    `${react}function makeStyles() { return css({ a: 1 }) }`,
    `${react}const make = () => styled('div')({})`,
    // a function with a capital letter that returns no JSX is not a component
    `${react}function Make() { return css({ a: 1 }) }`,
    `${react}function Make() { const a = css({}); return }`,
    // a callback or an anonymous function
    `${react}export default function () { return css({}) }`,
    `${react}items.map(() => css({}))`,
    // useMemo is deliberate memoisation, from the hook or from React
    `${react}function Card() { const c = useMemo(() => css({ a: 1 }), []); return <div className={c} /> }`,
    `${react}function Card() { const c = React.useMemo(() => { return styled('div')({}) }, []); return <c /> }`,
    `${react}function useThing() { return useMemo(() => StyleSheet.create({}), []) }`,
    // not UmberStyle's
    "import { styled, css } from 'other'\nfunction Card() { css({}); styled('div')({}); return <div /> }",
    'function css() {}\nfunction Card() { css({}); return <div /> }',
    `${react}function Card() { other.css({}); other.styled.div({}); StyleSheet.other({}); StyleSheet[create]({}); other(); return <div /> }`,
    `${react}function Card() { styled['div']({}); return <div /> }`,
    // a call that is only passed on
    `${react}function Card() { return <div onClick={() => {}} /> }\nconst x = memo(() => 1)`,
    `${react}const x = other(function Card() { return css({}) })`,
    `${react}const x = memo(css, function () { return css({}) })`,
    `${react}const x = memo(function () { return 1 }, css({}))`,
    `${react}const {A} = (() => { return css({}) })()`,
    `${react}const { a } = function () { return <div className={css({})} /> }`,
    `${react}const b = make()(() => { return <div className={css({})} /> })`,
  ],
  invalid: [
    {
      name: 'styled, css, keyframes and StyleSheet.create in a component',
      code: `${react}function Card() {\n  const Box = styled('div')({})\n  const c = css({})\n  const k = keyframes({})\n  const s = StyleSheet.create({})\n  return <Box className={c} />\n}`,
      errors: [
        { message: message('styled'), line: 3 },
        { message: message('css'), line: 4 },
        { message: message('keyframes'), line: 5 },
        { message: message('StyleSheet.create'), line: 6 },
      ],
    },
    {
      name: 'the member and template forms of styled, and css and keyframes as templates',
      code: `${react}const Card = () => {\n  const A = styled.div({})\n  const B = styled.div\`a: b;\`\n  const C = styled(A)\`a: b;\`\n  const c = css\`a: b;\`\n  const k = keyframes\`from {}\`\n  return <A />\n}`,
      errors: [
        { messageId: 'inRender', line: 3 },
        { messageId: 'inRender', line: 4 },
        { messageId: 'inRender', line: 5 },
        { messageId: 'inRender', line: 6 },
        { messageId: 'inRender', line: 7 },
      ],
    },
    {
      name: 'a hook, a function expression and an arrow',
      code: `${react}function useStyles() { return css({}) }\nconst useOther = function () { return css({}) }\nconst useThird = () => css({})`,
      errors: [
        { messageId: 'inRender', line: 2 },
        { messageId: 'inRender', line: 3 },
        { messageId: 'inRender', line: 4 },
      ],
    },
    {
      name: 'a component that returns JSX in an expression body, a condition, a logical and parentheses',
      code: `${react}const A = () => <div className={css({})} />\nfunction B() { const c = css({}); return ok ? <div /> : null }\nfunction C() { const c = css({}); return ok && <div /> }\nfunction D() { const c = css({}); return (<div />) }\nfunction E() { const c = css({}); return <></> }\nconst F = () => ok && <div className={css({})} />\nfunction G() { const c = css({}); return ok ? null : <div /> }`,
      errors: [
        { messageId: 'inRender', line: 2 },
        { messageId: 'inRender', line: 3 },
        { messageId: 'inRender', line: 4 },
        { messageId: 'inRender', line: 5 },
        { messageId: 'inRender', line: 6 },
        { messageId: 'inRender', line: 7 },
        { messageId: 'inRender', line: 8 },
      ],
    },
    {
      name: 'memo and forwardRef (also from React), a named function expression, and a handler inside a component',
      code: `${react}const A = memo(() => { css({}); return <div /> })\nconst B = React.forwardRef(function (props, ref) { css({}); return <div /> })\nconst C = function Inner() { css({}); return <div /> }\nfunction D() { const f = () => css({}); return <div onClick={f} /> }`,
      errors: [
        { messageId: 'inRender', line: 2 },
        { messageId: 'inRender', line: 3 },
        { messageId: 'inRender', line: 4 },
        { messageId: 'inRender', line: 5 },
      ],
    },
    {
      name: 'aliases and namespaces',
      code: "import { css as c } from '@umber-style/core'\nimport * as U from '@umber-style/core'\nfunction Card() { c({}); U.css({}); U.styled.div({}); U.StyleSheet.create({}); return <div /> }",
      errors: [
        { message: message('css') },
        { message: message('css') },
        { message: message('styled') },
        { message: message('StyleSheet.create') },
      ],
    },
    {
      name: 'a useMemo that is not the first argument is not the memo',
      code: `${react}function Card() { other(() => 1, () => css({})); return <div /> }\nfunction Card2() { useMemo(1, () => css({})); return <div /> }`,
      errors: [{ messageId: 'inRender' }, { messageId: 'inRender' }],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noStyledInRender.meta?.docs?.url).toBe(`${DOCS_URL}#no-styled-in-render`)
})
