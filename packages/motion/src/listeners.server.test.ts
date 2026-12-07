// @vitest-environment node
import { delay } from './delay'
import { hover } from './hover'
import { inView } from './inViewElement'
import { press } from './press'
import { resize } from './resize'
import { scrollInfo } from './scrollInfo'
import { attrEffect } from './attrEffect'

describe('delays, listeners and effects where there is no window', () => {
  it('give cleanups that do nothing and write nothing', () => {
    const element = { setAttribute: vi.fn() } as unknown as Element
    const fn = vi.fn()
    const cleanups = [
      delay(fn, 10),
      hover(element, fn),
      press(element, fn),
      inView(element, fn),
      scrollInfo(fn),
      resize(fn),
      resize(element, fn),
      attrEffect(element, { dataValue: 3 }),
    ]
    for (const cleanup of cleanups) expect(() => cleanup()).not.toThrow()
    expect(fn).not.toHaveBeenCalled()
    expect(element.setAttribute).not.toHaveBeenCalled()
  })
})
