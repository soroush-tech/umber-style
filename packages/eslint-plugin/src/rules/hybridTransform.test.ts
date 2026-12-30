import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { hybridTransform } from './hybridTransform'

const tester = new RuleTester({
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
})

const hybrid = "import { useTransformValue } from '@umber-style/motion/react-hybrid'\n"
const settings = { 'umber-style': { sources: ['@gild-ui/**'] } }

tester.run('hybrid-transform', hybridTransform, {
  valid: [
    // a worklet that reads with get(), uses Math and calls a worklet of the file
    `${hybrid}useTransformValue(() => { 'worklet'; return a.get() * 2 })`,
    `${hybrid}useTransformValue(function () { "worklet"; return Math.max(a.get(), b.get()) })`,
    `${hybrid}function clamp(x) { 'worklet'; return x }\nuseTransformValue(() => { 'worklet'; return clamp(a.get()) })`,
    `${hybrid}const half = (x) => { 'worklet'; return x / 2 }\nconst other = function (x) { 'worklet'; return x }\nuseTransformValue(() => { 'worklet'; return half(other(a.get())) })`,
    `${hybrid}useTransformValue(() => { 'worklet'; return a['get']() })`,
    // not the hybrid entry: the entries of a platform have their own rules
    "import { useTransformValue } from '@umber-style/motion/react'\nuseTransformValue(() => a.get() + other())",
    "import { useTransformValue } from '@umber-style/motion/react-native'\nuseTransformValue(() => b.value)",
    "import { useTransformValue } from 'other'\nuseTransformValue(() => a.value)",
    'function useTransformValue() {}\nuseTransformValue(() => a.value)',
    // an argument that is not a function written in place
    `${hybrid}useTransformValue()\nuseTransformValue(compute)\nuseTransformValue(...args)`,
    // a .value outside the function, another member, and a computed one that is not text
    `${hybrid}const x = a.value\nuseTransformValue(() => { 'worklet'; return a[b] + c.other })`,
    // a call outside the function of a transform
    `${hybrid}other()\nuseTransformValue(() => { 'worklet'; return 1 })\nother()`,
    // a module of the sources setting, written correctly
    {
      code: "import { useTransformValue } from '@gild-ui/react/motion'\nuseTransformValue(() => { 'worklet'; return a.get() })",
      settings,
    },
    // a module that is not listed
    "import { useTransformValue } from '@gild-ui/react/motion'\nuseTransformValue(() => a.value)",
  ],
  invalid: [
    // no directive, a block body: the fix puts it first, on a line of its own where the statement is
    {
      code: `${hybrid}useTransformValue(() => {\n  return a.get() * 2\n})`,
      output: `${hybrid}useTransformValue(() => {\n  'worklet';\n  return a.get() * 2\n})`,
      errors: [{ messageId: 'missingWorklet' }],
    },
    // on the line of the brace, or empty
    {
      code: `${hybrid}useTransformValue(() => { return a.get() })`,
      output: `${hybrid}useTransformValue(() => { 'worklet'; return a.get() })`,
      errors: [{ messageId: 'missingWorklet' }],
    },
    {
      code: `${hybrid}useTransformValue(function () {})`,
      output: `${hybrid}useTransformValue(function () { 'worklet';})`,
      errors: [{ messageId: 'missingWorklet' }],
    },
    // a directive that is not the first statement, or another one
    {
      code: `${hybrid}useTransformValue(() => {\n  const x = 1\n  'worklet'\n  return x\n})`,
      output: `${hybrid}useTransformValue(() => {\n  'worklet';\n  const x = 1\n  'worklet'\n  return x\n})`,
      errors: [{ messageId: 'missingWorklet' }],
    },
    {
      code: `${hybrid}useTransformValue(() => { 'use strict'; return 1 })`,
      output: `${hybrid}useTransformValue(() => { 'worklet'; 'use strict'; return 1 })`,
      errors: [{ messageId: 'missingWorklet' }],
    },
    // an expression body has no place for it: reported, not fixed
    {
      code: `${hybrid}useTransformValue(() => a.get() * 2)`,
      output: null,
      errors: [{ messageId: 'missingWorklet' }],
    },
    // a namespace import and a renamed one
    {
      code: "import * as M from '@umber-style/motion/react-hybrid'\nM.useTransformValue(() => 1)",
      output: null,
      errors: [{ messageId: 'missingWorklet' }],
    },
    {
      code: "import { useTransformValue as transform } from '@umber-style/motion/react-hybrid'\ntransform(() => { 'worklet'; return 1 })\ntransform(() => 2)",
      output: null,
      errors: [{ messageId: 'missingWorklet' }],
    },
    // a listed module is read as the hybrid entry
    {
      code: "import { useTransformValue } from '@gild-ui/react/motion'\nuseTransformValue(() => { return 1 })",
      output:
        "import { useTransformValue } from '@gild-ui/react/motion'\nuseTransformValue(() => { 'worklet'; return 1 })",
      settings,
      errors: [{ messageId: 'missingWorklet' }],
    },
    // .value, read as a member or as text
    {
      code: `${hybrid}useTransformValue(() => { 'worklet'; return a.value + b['value'] })`,
      errors: [{ messageId: 'noValue' }, { messageId: 'noValue' }],
    },
    // calls that are not the UI thread's
    {
      code: `${hybrid}useTransformValue(() => { 'worklet'; return fetchIt(a.get()) + Number.parseFloat(b) + c[d]() + e()() + a.get(1) })`,
      errors: [
        { messageId: 'uiThread', data: { name: 'fetchIt' } },
        { messageId: 'uiThread', data: { name: 'Number.parseFloat' } },
        { messageId: 'uiThread', data: { name: 'a call' } },
        { messageId: 'uiThread', data: { name: 'a call' } },
        { messageId: 'uiThread', data: { name: 'e' } },
        { messageId: 'uiThread', data: { name: 'a.get' } },
      ],
    },
    // a function of the file that is not a worklet, one that is not a function, and an import
    {
      code: `${hybrid}import { helper } from './helper'\nfunction plain(x) { return x }\nconst value = 3\nuseTransformValue(() => { 'worklet'; return plain(helper(value())) })`,
      errors: [
        { messageId: 'uiThread', data: { name: 'plain' } },
        { messageId: 'uiThread', data: { name: 'helper' } },
        { messageId: 'uiThread', data: { name: 'value' } },
      ],
    },
    // a function nested in the function is read too
    {
      code: `${hybrid}useTransformValue(() => { 'worklet'; return [1].map((x) => x + a.value) })`,
      errors: [{ messageId: 'uiThread', data: { name: 'a call' } }, { messageId: 'noValue' }],
    },
  ],
})

tester.run('hybrid-transform, through the names of the umbrellas', hybridTransform, {
  valid: [],
  invalid: ['react-hybrid-umber', 'umber-style/react-hybrid']
    .flatMap((name) => [`${name}/motion/hooks`, `${name}/motion/hooks/useTransformValue`])
    .map((source) => ({
      code: `import { useTransformValue } from '${source}'\nuseTransformValue(() => 1)`,
      output: null,
      errors: 1,
    })),
})

describe('hybrid-transform', () => {
  it('links its documentation', () => {
    expect(hybridTransform.meta?.docs?.url).toBe(`${DOCS_URL}#hybrid-transform`)
  })
})
