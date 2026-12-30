// The type tests of the shared style without the strict switch: `pnpm typecheck` compiles this file in the
// default programs only (the strict ones switch the strict style types on for the whole program, and
// exclude it). A length keeps taking any text there, and `fontWeight` and `lineHeight` a number.
import type { SharedStyleObject } from '@umber-style/core'
import { px, rem } from '@umber-style/react-hybrid'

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

  it('takes a length in rem, as any text', () => {
    const style: SharedStyleObject = { width: '14rem', padding: '1.5rem' }
    expect(style.width).toBe('14rem')
  })

  it('takes a number fontWeight besides the weights both platforms have', () => {
    const style: SharedStyleObject = { fontWeight: 450 }
    const named: SharedStyleObject = { fontWeight: 'bold' }
    expect([style.fontWeight, named.fontWeight]).toEqual([450, 'bold'])
  })

  it('takes a number lineHeight besides a length from px() or in rem', () => {
    const number: SharedStyleObject = { lineHeight: 20 }
    const points: SharedStyleObject = { lineHeight: px(20) }
    const relative: SharedStyleObject = { lineHeight: rem(1.25) }
    expect([number.lineHeight, points.lineHeight, relative.lineHeight]).toEqual([
      20,
      '20px',
      '1.25rem',
    ])
  })
})
