// The type tests of the shared style without the strict switch: `pnpm typecheck` compiles this file in the
// default programs only (the strict ones switch the strict style types on for the whole program, and
// exclude it). A length keeps taking any text there.
import type { SharedStyleObject } from '@umber-style/core'

describe('the shared style without isStrict', () => {
  it('takes a length with a unit, a shorthand and a calculation, as the platform types a dimension', () => {
    const style: SharedStyleObject = {
      padding: '10px',
      margin: '4px 8px',
      width: 'calc(100% - 8px)',
      gap: '1em',
      borderRadius: '50%',
    }
    expect(style.padding).toBe('10px')
  })
})
