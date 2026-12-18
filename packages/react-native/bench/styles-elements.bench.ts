// What one operation is, in this file, with the built React Native binding and production React over
// the stand-in platform module in `platform.ts` (a `StyleSheet.create` that returns its input):
//   48 elements   one `renderToString` of a provider with 48 elements of one styled component, whose
//                 base component is a stand-in view that renders an empty element with its children.
//                 This is the cost of resolving the styles of 48 elements (and of React), not of a
//                 native view. `flex` is the prop-driven component, one of 48 combinations for each
//                 element.
//   48 texts      the same with 12 styled containers of four styled `Text`s each: with text keys on the
//                 containers (the text scope: each container provides it, each `Text` reads it) and
//                 without (no provider, no scope), the cost the scope adds to a render (issue 199).
//   tree          the same around the tree of 500 styled elements: 100 rows of `Flex` with four `Cell`s.
// A render before the measurement made each case's styles. The platform's own cost (native view
// creation, style registration across the bridge) is not here.
import type { BenchConfig } from '@soroush.tech/bench'
import { KINDS, LABELS } from '../../../bench/src/components'
import { createFortyEight, createSpaced, createTexts, createTree, prepare } from './fixtures'

export default {
  name: 'react native: resolve the styles of 48 elements and of the tree',
  cases: {
    ...Object.fromEntries(
      KINDS.map((kind) => [
        `48 elements, ${LABELS[kind]}`,
        prepare((setup) => createFortyEight(setup, kind)),
      ])
    ),
    '48 elements, a style prop that covers no longhand': prepare((setup) =>
      createSpaced(setup, false)
    ),
    '48 elements, a style prop whose shorthands cover longhands': prepare((setup) =>
      createSpaced(setup, true)
    ),
    '48 texts in containers that name no text key': prepare((setup) => createTexts(setup, false)),
    '48 texts in containers that name a colour and a size': prepare((setup) =>
      createTexts(setup, true)
    ),
    'tree of 500 elements, render to a string': prepare(createTree),
  },
} satisfies BenchConfig
