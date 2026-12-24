// What one operation is, in this file: one `styler.getClassName(props, undefined, undefined)`, which is
// what a render of a styled component asks of the core, for a class the cache already holds.
//   fixed styles     a style list with no function: the class does not depend on the props
//   function         a fixed style and a function of the prop `tone`, with a hover key
//   reads 4 props    a function that reads four props, given two more that it does not read
//   reads all props  a function that takes the rest of its props with a spread: the input memo cannot
//                    remember it, so it stops, and the call should cost what it costs with the memo off
// "One input" is the same values in each call, "8 inputs" one of eight values of `tone`, in order: as many
// as the input memo keeps. "8 inputs, then the last" is the eight once, then the eighth in every call: a
// component that showed its variants and renders the last one again. The props are a new object each
// call, as in a render.
//   memos off      the default
//   style memo     the cache has `hasStyleMemo`: the class is found by the contents of the style
//   input memo     the styler has `inputMemo`: the class is found by the props the function read
// Each case has an engine of its own, made warm before the measurement: its classes are made, and the
// input memo that stops has stopped.
import type { BenchConfig } from '@soroush.tech/bench'
import type { StyleInput } from '../src/index'
import { core } from './core'

/** Which memo a case runs with; both are off by default. */
interface Memos {
  hasStyleMemo?: boolean
  inputMemo?: boolean
}

/** The calls made before a case is measured: more than the 16 misses in a row that stop the input memo. */
const WARM_CALLS = 64

const base: StyleInput = { position: 'relative' }
const fixedStyles: StyleInput[] = [{ position: 'relative', width: 100, height: 8 }]
const toneStyles: StyleInput[] = [
  base,
  ({ tone }: { tone: number }) => ({ opacity: tone / 4, width: 100, ':hover': { opacity: 1 } }),
]
const fourPropsStyles: StyleInput[] = [
  base,
  ({ tone, size, kind, on }: { tone: number; size: number; kind: string; on: boolean }) => ({
    opacity: tone / 4,
    width: size,
    color: kind,
    height: on ? 1 : 2,
  }),
]
const allPropsStyles: StyleInput[] = [
  base,
  ({ tone, ..._rest }: { tone: number }) => ({ opacity: tone / 4 }),
]

const createOneInput = () => ({ tone: 2 })
const createToneInput = (count: number) => ({ tone: count % 8 })
const createLastInput = (count: number) => ({ tone: Math.min(count, 7) })
const createWideInput = (count: number) => ({
  tone: count % 8,
  size: 3,
  kind: 'red',
  on: true,
  title: 'a',
  tabIndex: 0,
})

/** One case: a styler of `styles` over a fresh engine, warm, called with the props of `createProps`. */
function createCase(
  styles: StyleInput[],
  createProps: (count: number) => Record<string, unknown>,
  { hasStyleMemo, inputMemo }: Memos = {}
) {
  const cache = core.createCache({
    prefix: 'b',
    sheet: core.createMemorySheet(),
    hasDevChecks: false,
    hasStyleMemo,
  })
  const engine = core.createEngine({ palette: { text: 'black' } }, { cache })
  const styler = engine.createStyler({ name: 'Bar', inputMemo }, styles)
  let count = 0
  const run = () => styler.getClassName(createProps(count++), undefined, undefined)
  for (let call = 0; call < WARM_CALLS; call++) run()
  return run
}

const styleMemo: Memos = { hasStyleMemo: true }
const inputMemo: Memos = { inputMemo: true }

export default {
  name: 'core: the class of a styled component for its props',
  cases: {
    'fixed styles': createCase(fixedStyles, createOneInput),
    'function, one input, memos off': createCase(toneStyles, createOneInput),
    'function, 8 inputs, memos off': createCase(toneStyles, createToneInput),
    'function, one input, style memo': createCase(toneStyles, createOneInput, styleMemo),
    'function, 8 inputs, style memo': createCase(toneStyles, createToneInput, styleMemo),
    'function, one input, input memo': createCase(toneStyles, createOneInput, inputMemo),
    'function, 8 inputs, input memo': createCase(toneStyles, createToneInput, inputMemo),
    'function, 8 inputs, then the last, input memo': createCase(
      toneStyles,
      createLastInput,
      inputMemo
    ),
    'reads 4 props, 8 inputs, input memo': createCase(fourPropsStyles, createWideInput, inputMemo),
    'reads all props, one input, memos off': createCase(allPropsStyles, createOneInput),
    'reads all props, one input, input memo': createCase(allPropsStyles, createOneInput, inputMemo),
  },
} satisfies BenchConfig
