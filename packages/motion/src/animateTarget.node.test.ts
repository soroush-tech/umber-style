// @vitest-environment node
import { animate } from './animate'
import { styleValue } from './styleValue'

describe('animate where there is nothing to run on', () => {
  it('leaves a value as it is and gives controls that are done, with no frames', async () => {
    expect(typeof requestAnimationFrame).toBe('undefined')
    const x = styleValue(3)
    const controls = animate(x, 9, { duration: 100 })
    expect(x.get()).toBe(3)
    expect(x.isAnimating()).toBe(false)
    await expect(controls.finished).resolves.toBeUndefined()
    const sequence = animate([[x, 9, { duration: 100 }]])
    await expect(sequence.finished).resolves.toBeUndefined()
  })
})
