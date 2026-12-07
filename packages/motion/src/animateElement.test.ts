import { animate } from './animate'
import { fromCss, toCss } from './easingCss'
import { easeOut } from './presets'

/** A small stand-in for the browser's `Animation`: what the controls call, and what they read. */
function createFakeAnimation() {
  let settle: { resolve: () => void; reject: (error: unknown) => void } | undefined
  const fake = {
    currentTime: 0 as number | null,
    playbackRate: 1,
    calls: [] as string[],
    finished: new Promise<unknown>((resolve, reject) => {
      settle = { resolve: () => resolve(fake), reject }
    }),
    play: () => fake.calls.push('play'),
    pause: () => fake.calls.push('pause'),
    cancel: () => {
      fake.calls.push('cancel')
      settle?.reject(new Error('AbortError'))
    },
    finish: () => {
      fake.calls.push('finish')
      settle?.resolve()
    },
    commitStyles: vi.fn(),
  }
  return fake
}

function createFakeElement() {
  const animation = createFakeAnimation()
  const element = {
    animate: vi.fn((_keyframes: unknown, _timing: unknown) => animation),
    setAttribute: vi.fn(),
  }
  return {
    element: element as unknown as Element,
    animate: element.animate,
    animation,
    raw: element,
  }
}

describe('animate an element', () => {
  it('runs the browser animation with the options as its timing, and nothing else', () => {
    const { element, animate: run, animation, raw } = createFakeElement()
    const keyframes = [{ opacity: 0 }, { opacity: 1 }]
    animate(element, keyframes, {
      duration: 300,
      delay: 50,
      endDelay: 20,
      easing: 'ease-in-out',
      iterations: 2,
      direction: 'alternate',
      fill: 'forwards',
    })
    expect(run).toHaveBeenCalledWith(keyframes, {
      duration: 300,
      delay: 50,
      endDelay: 20,
      easing: 'ease-in-out',
      iterations: 2,
      direction: 'alternate',
      fill: 'forwards',
    })
    expect(animation.commitStyles).not.toHaveBeenCalled()
    expect(raw.setAttribute).not.toHaveBeenCalled()
  })

  it('writes an easing description as CSS text and keeps the default fill when none is given', () => {
    const { element, animate: run } = createFakeElement()
    animate(element, { opacity: [0, 1] }, { duration: 100, easing: easeOut })
    const timing = run.mock.calls[0]?.[1] as Record<string, unknown>
    expect(timing.easing).toBe(easeOut)
    const described = createFakeElement()
    animate(described.element, { opacity: [0, 1] }, { duration: 100, easing: fromCss(easeOut)! })
    const [, describedTiming] = described.animate.mock.calls[0] as unknown[]
    expect((describedTiming as { easing: string }).easing).toBe(toCss(fromCss(easeOut)!))
    expect(timing.fill).toBeUndefined()
    expect(timing.duration).toBe(100)
  })

  it('maps its controls onto the animation', async () => {
    const { element, animation } = createFakeElement()
    const controls = animate(element, [{ opacity: 0 }, { opacity: 1 }], { duration: 100 })
    controls.play()
    controls.pause()
    controls.complete()
    controls.stop()
    expect(animation.calls).toEqual(['play', 'pause', 'finish', 'cancel'])
    controls.time = 40
    expect(animation.currentTime).toBe(40)
    expect(controls.time).toBe(40)
    animation.currentTime = null
    expect(controls.time).toBe(0)
    controls.speed = 2
    expect(animation.playbackRate).toBe(2)
    expect(controls.speed).toBe(2)
    expect('then' in controls).toBe(false)
    await expect(controls.finished).resolves.toBeUndefined()
  })

  it('resolves finished on completion, and on a stop with no rejection', async () => {
    const done = createFakeElement()
    const completed = animate(done.element, [{ opacity: 0 }, { opacity: 1 }], { duration: 10 })
    done.animation.finish()
    await expect(completed.finished).resolves.toBeUndefined()
    const stopped = createFakeElement()
    const cancelled = animate(stopped.element, [{ opacity: 0 }, { opacity: 1 }], { duration: 10 })
    cancelled.stop()
    await expect(cancelled.finished).resolves.toBeUndefined()
  })

  it('has no end to complete for iterations that never end', () => {
    const { element, animation } = createFakeElement()
    const controls = animate(element, [{ opacity: 0 }, { opacity: 1 }], {
      duration: 10,
      iterations: Infinity,
    })
    expect(() => controls.complete()).toThrow(RangeError)
    expect(animation.calls).toEqual([])
  })

  it('does nothing and gives controls that are done where there is no element.animate', async () => {
    const bare = {} as Element
    const controls = animate(bare, [{ opacity: 0 }], { duration: 10 })
    controls.play()
    controls.pause()
    controls.stop()
    controls.complete()
    controls.time = 5
    expect(controls.time).toBe(5)
    expect(controls.speed).toBe(1)
    await expect(controls.finished).resolves.toBeUndefined()
    await expect(
      animate(null as unknown as Element, [], { duration: 10 }).finished
    ).resolves.toBeUndefined()
    expect(() => animate(bare, [], { duration: -1 })).toThrow(RangeError)
  })
})
