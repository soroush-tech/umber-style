// @vitest-environment node
import { createFinishedControls } from './animateOptions'
import { hasWindow } from './driver'
import { pointerValue } from './pointerValue'
import { scrollTo } from './scrollTo'
import { scrollVelocityValue } from './scrollVelocityValue'
import { smoothScroll } from './smoothScroll'

describe('the drivers where there is no window', () => {
  it('has no window', () => {
    expect(hasWindow()).toBe(false)
  })

  it('gives values that stay at their first number, and listen to nothing', () => {
    const pointer = pointerValue({ axis: 'y' })
    const velocity = scrollVelocityValue()
    expect(pointer.get()).toBe(0.5)
    expect(velocity.get()).toBe(0)
    pointer.set(0.9)
    expect(pointer.get()).toBe(0.9)
    expect(() => {
      pointer.destroy()
      velocity.destroy()
    }).not.toThrow()
  })

  it('does nothing for a scroll, and gives controls that are done', async () => {
    const controls = scrollTo('#target', { duration: 400 })
    await expect(controls.finished).resolves.toBeUndefined()
    expect(Object.keys(controls)).toEqual(Object.keys(createFinishedControls()))
    expect(() => smoothScroll()()).not.toThrow()
  })

  it('still refuses a duration that is not valid', () => {
    expect(() => scrollTo(0, { duration: -1 })).toThrow(RangeError)
  })
})
