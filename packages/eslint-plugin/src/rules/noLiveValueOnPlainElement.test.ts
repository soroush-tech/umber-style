import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noLiveValueOnPlainElement } from './noLiveValueOnPlainElement'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const react = "import { useStyleValue, css, apply, styled } from 'umber-style/react'\n"
const message = (name: string, call: string) =>
  `The useStyleValue value ${name} is read in ${call}() for a plain element, where the engine cannot write it on the element; it keeps a rule on :root and each change makes the browser recheck every element. Give it to the style of a styled component instead.`

tester.run('no-live-value-on-plain-element', noLiveValueOnPlainElement, {
  valid: [
    // a styled component reads the value: the fast path
    `${react}const Thumb = styled('div')({})\nfunction S() { const [left] = useStyleValue(10); return <Thumb style={{ left }} /> }`,
    // css() given to the style of a styled component, or to a component, or assigned
    `${react}function S() { const [w] = useStyleValue(10); return <Thumb style={css({ width: w })} /> }`,
    `${react}function S() { const [w] = useStyleValue(10); return <Thumb className={css({ width: w })} /> }`,
    `${react}function S() { const [w] = useStyleValue(10); const c = css({ width: w }); return <div className={c} /> }`,
    `${react}function S() { const [w] = useStyleValue(10); return <A.B className={css({ width: w })} /> }`,
    `${react}function S() { const [w] = useStyleValue(10); return <div title={css({ width: w })} /> }`,
    // a value that is not live, a name that is only a key or a member, a value read outside css and apply
    `${react}function S() { const [w] = useState(10); return <div className={css({ width: w })} /> }`,
    `${react}function S() { const [w] = useStyleValue(10); return <div className={css({ w: 1, x: o.w, [other]: 2 })} /> }`,
    `${react}function S() { const [w] = useStyleValue(10); return <div className={w.get()} id={String(w)} /> }`,
    `${react}function S() { const [, set] = useStyleValue(10); return <div className={css({ set: 1 })} /> }`,
    `${react}function S() { const [{ w }] = useStyleValue(10); return <div className={css({ w })} /> }`,
    `${react}const w = 1\nfunction S() { const [x] = useStyleValue(10); return <div className={css({ w })} /> }`,
    // another package, a local function with the name, a call that is not a declaration of one
    "import { useStyleValue } from 'other'\nimport { css } from 'umber-style/react'\nfunction S() { const [w] = useStyleValue(10); return <div className={css({ w })} /> }",
    `${react}function S() { const [w] = useStyleValue(10); return <div className={other({ w })} /> }`,
    `${react}function S() { const [w] = value; const q = useStyleValue; return <div className={css({ w })} /> }`,
    `${react}function S() { const [w] = useStyleValue; return <div className={css({ w })} /> }`,
    // apply with no live value
    `${react}function S() { const [w] = useStyleValue(10); return <div {...apply(styles.box)} /> }`,
    // a tag that is not css
    `${react}function S() { const [w] = useStyleValue(10); return <div className={other\`width: \${w}\`} /> }`,
  ],
  invalid: [
    {
      name: 'a live value in the css class of a plain element',
      code: `${react}function S() {\n  const [width, setWidth] = useStyleValue(10)\n  return <div className={css({ width })} />\n}`,
      errors: [{ message: message('width', 'css'), line: 4 }],
    },
    {
      name: 'a live value in apply() on a plain element, in a nested value and a template',
      code: `${react}function S() {\n  const [w] = useStyleValue(10)\n  return <p {...apply(styles.box, { left: \`\${w}px\` })} />\n}`,
      errors: [{ message: message('w', 'apply'), line: 4 }],
    },
    {
      name: 'css as a template, and with a class name wrapped in another call',
      code: `${react}function S() {\n  const [w] = useStyleValue(10)\n  return <div className={cx(css\`width: \${w}px;\`)} />\n}`,
      errors: [{ message: message('w', 'css') }],
    },
    {
      name: 'the whole result, an alias, a namespace, and a value used in two places',
      code: "import { useStyleValue as live, css } from 'umber-style/react'\nimport * as U from '@umber-style/core'\nfunction S() {\n  const w = live(10)\n  const [x] = U.useStyleValue(1)\n  return <div className={css({ a: w, b: x, c: x })} />\n}",
      errors: [
        { message: message('w', 'css') },
        { message: message('x', 'css') },
        { message: message('x', 'css') },
      ],
    },
    {
      name: 'a shorthand property',
      code: `${react}function S() { const [w] = useStyleValue(10); return <div className={css({ w })} /> }`,
      errors: [{ messageId: 'plainElement' }],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noLiveValueOnPlainElement.meta?.docs?.url).toBe(
    `${DOCS_URL}#no-live-value-on-plain-element`
  )
})
