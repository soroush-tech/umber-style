// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { animate } from './animate'
import { startManualClock, type ManualClock } from './frame'
import { easeOut } from './presets'
import { styleValue } from './styleValue'

// The examples of docs/motion.md#animate. Each region is copied into the page as it is.

let clock: ManualClock
let count = 0

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

/** An element whose `animate` is a stand-in: jsdom has none. It records what it was given. */
function createElementStandIn() {
  const calls: unknown[][] = []
  const finish: (() => void)[] = []
  const element = {
    animate(...args: unknown[]) {
      calls.push(args)
      return {
        currentTime: 0,
        playbackRate: 1,
        finished: new Promise((resolve) => finish.push(() => resolve(undefined))),
        play() {},
        pause() {},
        cancel() {},
        finish: () => finish.forEach((done) => done()),
      }
    },
  } as unknown as HTMLElement
  return { element, calls }
}

describe('animate in the docs', () => {
  it('animates a value to a target, through keyframes, and text', () => {
    const cache = createCache({ prefix: `ad${++count}` })
    // region: animate-value
    const x = styleValue(0, { unit: 'px', cache })
    animate(x, 100, { duration: 300, easing: 'ease-out' }) // from where it is, to 100
    animate(x, [0, 100, 40], { duration: 600, offsets: [0, 0.3, 1] }) // the first keyframe is the start

    const tint = styleValue('#000000', { cache })
    animate(tint, '#ffffff', { duration: 400, delay: 100 }) // text is mixed: colours in Oklab
    // endregion: animate-value
    clock.advance(16)
    expect(x.isAnimating()).toBe(true)
    expect(tint.get()).toBe('#000000')
    for (let index = 0; index < 20; index++) clock.advance(40)
    expect(x.get()).toBe(40)
    expect(tint.get()).toBe('#ffffff')
  })

  it('animates an element with the browser animation and leaves its end to its class', () => {
    const { element, calls } = createElementStandIn()
    // region: animate-element
    const fade = animate(element, [{ opacity: 0 }, { opacity: 1 }], {
      duration: 300,
      easing: easeOut,
    })
    // element.animate(keyframes, { duration: 300, easing: 'cubic-bezier(0, 0, 0.58, 1)' }):
    // no commitStyles() and no style attribute: the class of the element decides what stays
    // endregion: animate-element
    expect(calls).toHaveLength(1)
    expect(calls[0]?.[1]).toMatchObject({ duration: 300, easing: easeOut })
    expect(fade.time).toBe(0)
  })

  it('runs a sequence of segments with positions and labels', () => {
    const cache = createCache({ prefix: `ad${++count}` })
    const { element: title, calls } = createElementStandIn()
    const { element: subtitle } = createElementStandIn()
    const x = styleValue(0, { cache })
    const y = styleValue(0, { cache })
    // region: animate-sequence
    const intro = animate([
      [title, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }],
      [x, 100, { duration: 400, at: '-100' }], // 100 ms before the title ends
      'settled', // a label at the end of the segment before
      [subtitle, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, at: 'settled' }],
      [y, 50, { duration: 300, at: '<' }], // with the start of the segment before
    ])
    // endregion: animate-sequence
    expect(calls[0]?.[1]).toMatchObject({ duration: 300, delay: 0 })
    expect(intro.speed).toBe(1)
    intro.stop()
  })

  it('has controls that play, pause, seek, change speed and finish', async () => {
    const cache = createCache({ prefix: `ad${++count}` })
    const x = styleValue(0, { cache })
    // region: animate-controls
    const run = animate(x, 100, { duration: 1000 })
    run.pause()
    run.time = 500 // milliseconds on its own clock, delay included
    run.speed = 2
    run.play()
    run.complete() // jumps to the end, as a completion
    await run.finished // resolves on completion and on stop(), and never rejects
    // endregion: animate-controls
    expect(x.get()).toBe(100)
  })
})
