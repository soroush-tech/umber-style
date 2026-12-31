import { keep } from '@umber-style/rtl'
import type { SharedStyleObject } from '@umber-style/react-hybrid'

export const indicator = (shift: number, scale: number) =>
  ({
    native: { transform: keep([{ translateX: shift }, { scaleX: scale }]) },
  }) satisfies SharedStyleObject

describe('the example of keep.docs.md', () => {
  it('keeps the list', () => {
    expect(indicator(4, 2).native.transform).toBeDefined()
  })
})
