import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { noLayoutAnimation } from './noLayoutAnimation'

const tester = new RuleTester({
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
})

const react = "import { styled, css, keyframes, StyleSheet } from 'umber-style/react'\n"
const motion = "import { transition, animation } from '@umber-style/motion'\n"
const message = (property: string) =>
  `Animating ${property} makes the browser lay out and paint every frame; animate transform (translate, scale) instead. For a size that pushes content, transition the grid tracks of the parent (grid-template-columns, grid-template-rows).`

tester.run('no-layout-animation', noLayoutAnimation, {
  valid: [
    // transform and opacity
    `${react}keyframes({ from: { transform: 'translateX(0)', opacity: 0 }, to: { transform: 'none' } })`,
    `${react}keyframes([{ offset: 0, transform: 'none' }, { offset: 1, translate: '4px' }])`,
    `${react}keyframes\`from { transform: none; } to { opacity: 1; translate: 0 }\``,
    `${motion}transition({ property: 'opacity', duration: 200 })\ntransition({ property: 'transform', duration: 200 })`,
    `${react}css({ transition: 'transform 200ms, opacity 1s', width: 10 })`,
    // all, a custom property, a token: not flagged
    `${motion}transition({ duration: 200 })\ntransition({ property: 'all', duration: 200 })`,
    `${react}css({ transition: 'all 200ms', transitionProperty: 'var(--left)' })`,
    // layout properties that are only set, not animated
    `${react}const A = styled('div')({ top: 0, width: 10, margin: 4, '&:hover': { left: 4 } })`,
    `${react}const s = StyleSheet.create({ a: { width: 4, padding: 2 } })`,
    // values that are not text, steps that are not objects, arguments that are not the shapes
    `${react}css({ transition: x, transitionProperty: \`\${a}\`, other: 1 })`,
    `${react}css({ transition: 1 })`,
    `${react}keyframes()\nkeyframes(steps)\nkeyframes({ from: 1, ...rest, to: x })\nkeyframes([a, ...b, { ...c }])\nkeyframes(() => { return { from: { top: 0 } } })`,
    `${react}keyframes({ from: { [a]: 1, ...b } })`,
    `${react}const steps = [1]\nkeyframes(steps)`,
    `${motion}transition()\ntransition(options)\ntransition({ duration: 1, ...rest })\ntransition({ property: width, duration: 1 })\ntransition({ property: 1 })`,
    `${motion}transition({ property: \`\${p}\`, duration: 1 })`,
    `${motion}animation({ keyframes: 'a', duration: 100 })`,
    // not UmberStyle's, or not a call this rule reads
    "import { keyframes, css, transition } from 'other'\nkeyframes({ from: { top: 0 } })\ncss({ transition: 'width 1s' })\ntransition({ property: 'width' })",
    'function keyframes() {}\nkeyframes({ from: { top: 0 } })',
    `${react}other({ transition: 'width 1s' })\nother\`transition: width 1s\``,
    `${react}transition\`width\``,
    `${react}css\`color: red; transition: opacity 1s;\``,
    `${react}css\`color: red;\``,
    `${react}styled('div')({ color: 'red' })\nstyled.div\`color: red;\``,
    `${react}css([,])\ncss({ ...rest, a: 1 })`,
    // a function of the theme that returns a block, or an object of a let
    `${react}css((t) => { return { transition: 'width 1s' } })`,
    `${react}const q = { transition: 'width 1s' }\ncss(other)`,
    // a zero duration animates nothing
    `${motion}transition({ property: 'height', duration: 0 })\ntransition({ property: 'width', duration: '0s' })\ntransition({ property: 'width', duration: '0ms' })`,
    `${react}css({ transition: 'height 0s', '&:hover': { transition: 'width 0ms ease, left .0s' } })`,
    `${react}css({ transition: 'height 0s cubic-bezier(0.1, 0.7, 1, 0.1)' })`,
    `${react}css({ transitionProperty: 'height', transitionDuration: '0s' })\ncss({ 'transition-property': 'width, left', 'transition-duration': '0s, 0ms' })\ncss({ transitionProperty: 'width', transitionDuration: 0 })`,
    `${react}css\`transition: height 0s, width 0ms;\``,
    // allowed by the option, in camelCase or kebab-case
    {
      code: `${react}keyframes({ from: { minWidth: 0 }, to: { 'min-width': 1 } })\ncss({ transition: 'width 1s' })`,
      options: [{ allow: ['min-width', 'width'] }],
    },
    {
      code: `${react}css({ transitionProperty: 'maxHeight' })\ncss\`transition: max-height 1s; transition-property: width;\`\nkeyframes\`from { width: 0 }\``,
      options: [{ allow: ['maxHeight', 'width'] }],
    },
  ],
  invalid: [
    {
      name: 'the object form of keyframes: each step, in camelCase and kebab-case',
      code: `${react}keyframes({\n  from: { top: 0, minWidth: 1 },\n  '50%': { 'margin-left': 2, opacity: 1 },\n  to: { insetInline: 3, paddingBlock: 4, maxHeight: 5, height: 6, right: 7, bottom: 8, inset: 9, left: 1, width: 1 },\n})`,
      errors: [
        { message: message('top'), line: 3 },
        { message: message('minWidth'), line: 3 },
        { message: message('margin-left'), line: 4 },
        { message: message('insetInline'), line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
        { messageId: 'layoutAnimation', line: 5 },
      ],
    },
    {
      name: 'the array of blocks, a function of the theme, a const of the file, a label',
      code: `${react}keyframes([{ offset: 0, left: 0 }, { offset: 1, left: 10 }])\nkeyframes((theme) => ({ from: { width: 0 } }), { label: 'grow' })\nconst steps = { to: { top: 1 } }\nkeyframes(steps)`,
      errors: [
        { message: message('left'), line: 2 },
        { message: message('left'), line: 2 },
        { message: message('width'), line: 3 },
        { message: message('top'), line: 4 },
      ],
    },
    {
      name: 'the template form of keyframes, as written and with expressions',
      code: `${react}keyframes\`\n  from { top: 0; opacity: 0 }\n  to { top: \${x}px; margin-left : 4px; }\n\``,
      errors: [
        { message: message('top'), line: 3, column: 10 },
        { message: message('top'), line: 4, column: 8 },
        { message: message('margin-left'), line: 4 },
      ],
    },
    {
      name: 'transition() of motion: one property, and a list',
      code: `${motion}transition({ property: 'width', duration: 200 })\ntransition({ property: 'left, opacity, max-height', duration: 200 })\ntransition({ property: \`top\`, duration: 1 })`,
      errors: [
        { message: message('width'), line: 2 },
        { message: message('left'), line: 3 },
        { message: message('max-height'), line: 3 },
        { message: message('top'), line: 4 },
      ],
    },
    {
      name: 'a transition of a style: in a styled component, css, a sheet, a nested selector, an array and a function of props',
      code: `${react}const A = styled('div')({ transition: 'width 200ms ease, opacity 1s', '&:hover': { transitionProperty: 'height' } })\nconst B = styled.div((p) => ({ 'transition-property': 'margin' }))\ncss({ transition: \`top 1s\` })\nStyleSheet.create({ a: { transition: 'padding-left 1s cubic-bezier(0.1, 0.2, 0.3, 0.4)' } })\nstyled('div')([{ transition: 'left 1s' }])`,
      errors: [
        { message: message('width'), line: 2 },
        { message: message('height'), line: 2 },
        { message: message('margin'), line: 3 },
        { message: message('top'), line: 4 },
        { message: message('padding-left'), line: 5 },
        { message: message('left'), line: 6 },
      ],
    },
    {
      name: 'a transition in a template of styled and css',
      code: `${react}const A = styled.div\`\n  color: red;\n  transition: width 1s, opacity 1s;\n\`\ncss\`transition-property: left;\`\nstyled('div')\`transition: opacity 1s; transition: top 1s;\``,
      errors: [
        { message: message('width'), line: 4 },
        { message: message('left'), line: 6 },
        { message: message('top'), line: 7 },
      ],
    },
    {
      name: 'aliases and namespaces',
      code: "import { keyframes as kf } from '@umber-style/core'\nimport * as U from '@umber-style/core'\nkf({ from: { top: 0 } })\nU.keyframes({ from: { left: 0 } })\nU.css({ transition: 'right 1s' })\nU.StyleSheet.create({ a: { transition: 'bottom 1s' } })",
      errors: [
        { message: message('top'), line: 3 },
        { message: message('left'), line: 4 },
        { message: message('right'), line: 5 },
        { message: message('bottom'), line: 6 },
      ],
    },
    {
      name: 'the same step reported once',
      code: `${react}const steps = { to: { top: 1 } }\nkeyframes(steps)\nkeyframes(steps)`,
      errors: [{ message: message('top'), line: 2 }],
    },
    {
      name: 'a duration that is not zero, in any entry, is reported; a zero one is not',
      code: `${motion}transition({ property: 'height', duration: 1 })\ntransition({ property: 'height' })\ntransition({ property: 'width', duration: x })\ntransition({ property: 'top', duration: '1s' })`,
      errors: [
        { message: message('height'), line: 2 },
        { message: message('height'), line: 3 },
        { message: message('width'), line: 4 },
        { message: message('top'), line: 5 },
      ],
    },
    {
      name: 'a shorthand of several entries: only the zero one is left out',
      code: `${react}css({ transition: 'height 0s, width 200ms, left 0.5s linear, top' })\ncss({ transitionProperty: 'height', transitionDuration: '0s, 1s' })\ncss({ transition: 'height 1s', transitionDuration: x })`,
      errors: [
        { message: message('width'), line: 2 },
        { message: message('left'), line: 2 },
        { message: message('top'), line: 2 },
        { message: message('height'), line: 3 },
        { message: message('height'), line: 4 },
      ],
    },
    {
      name: 'on a file of React Native, the message names its layout pass',
      code: `${react}keyframes({ from: { width: 0 } })\ncss({ transition: 'height 1s' })\ncss\`transition: left 1s;\`\nkeyframes\`from { top: 0 }\``,
      filename: 'Sidebar.native.tsx',
      errors: [
        { messageId: 'layoutAnimationNative', data: { property: 'width' }, line: 2 },
        { messageId: 'layoutAnimationNative', line: 3 },
        { messageId: 'layoutAnimationNative', line: 4 },
        { messageId: 'layoutAnimationNative', line: 5 },
      ],
    },
    {
      name: 'the native message, in full; a name with native in it elsewhere is a web file',
      code: `${react}css({ transition: 'width 1s' })`,
      filename: 'src/ui/Sidebar.native.ts',
      errors: [
        {
          message:
            'Animating width makes React Native lay out on every frame; animate transform (translate, scale) instead.',
        },
      ],
    },
    {
      code: `${react}css({ transition: 'width 1s' })`,
      filename: 'native/Sidebar.tsx',
      errors: [{ messageId: 'layoutAnimation' }],
    },
    {
      name: 'a property that is not in allow is still reported',
      code: `${react}css({ transition: 'width 1s, height 1s' })\nkeyframes({ from: { left: 0, width: 0 } })\ncss\`transition: height 1s, width 1s;\``,
      options: [{ allow: ['width'] }],
      errors: [
        { message: message('height'), line: 2 },
        { message: message('left'), line: 3 },
        { message: message('height'), line: 4 },
      ],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(noLayoutAnimation.meta?.docs?.url).toBe(`${DOCS_URL}#no-layout-animation`)
})
