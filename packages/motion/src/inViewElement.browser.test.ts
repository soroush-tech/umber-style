import { createCache, createLazyEngine } from '@umber-style/core'
import { inView } from './inViewElement'

let count = 0
const stops: (() => void)[] = []

/** `inView`, with the cleanup kept for the end of the test. */
const watch: typeof inView = (...args) => {
  const stop = inView(...args)
  stops.push(stop)
  return stop
}

afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
})

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** A page 4000 pixels high with a box of `height` whose top is `top` pixels from the top of the page. */
function createBox(top: number, height: number): HTMLElement {
  const engine = createLazyEngine({ cache: createCache({ prefix: `ie${++count}` }) })
  const page = document.createElement('div')
  page.className = engine.css({ position: 'relative', height: 4000, width: 300 })
  const box = document.createElement('div')
  box.className = engine.css({ position: 'absolute', top, left: 0, height, width: 100 })
  page.append(box)
  document.body.append(page)
  return box
}

describe('inView in a real browser', () => {
  it('uses the margin to see an element before it reaches its root', async () => {
    // A scroller is the root: the margin of the viewport does not reach out of the frame a test runs in.
    const engine = createLazyEngine({ cache: createCache({ prefix: `ie${++count}` }) })
    const root = document.createElement('div')
    root.className = engine.css({ position: 'relative', height: 200, width: 200, overflow: 'auto' })
    const tall = document.createElement('div')
    tall.className = engine.css({ position: 'relative', height: 1000 })
    const box = document.createElement('div')
    box.className = engine.css({ position: 'absolute', top: 300, left: 0, height: 50, width: 50 })
    tall.append(box)
    root.append(tall)
    document.body.append(root)
    const plain = vi.fn()
    const early = vi.fn()
    watch(box, plain, { root })
    watch(box, early, { root, margin: '0px 0px 200px 0px' })
    await vi.waitFor(() => expect(early).toHaveBeenCalledTimes(1))
    await wait(100)
    expect(plain).not.toHaveBeenCalled()
  })

  it('uses the amount to say how much must show, and calls leave when it goes out', async () => {
    const box = createBox(window.innerHeight - 50, 200)
    const some = vi.fn()
    const half = vi.fn()
    const all = vi.fn()
    const leaveHalf = vi.fn()
    watch(box, some)
    watch(
      box,
      () => {
        half()
        return leaveHalf
      },
      { amount: 0.5 }
    )
    watch(box, all, { amount: 'all' })
    await vi.waitFor(() => expect(some).toHaveBeenCalledTimes(1))
    await wait(100)
    expect(half).not.toHaveBeenCalled()
    expect(all).not.toHaveBeenCalled()
    window.scrollTo({ top: 100, behavior: 'instant' })
    await vi.waitFor(() => expect(half).toHaveBeenCalledTimes(1))
    expect(all).not.toHaveBeenCalled()
    window.scrollTo({ top: 250, behavior: 'instant' })
    await vi.waitFor(() => expect(all).toHaveBeenCalledTimes(1))
    window.scrollTo({ top: 1000, behavior: 'instant' })
    await vi.waitFor(() => expect(leaveHalf).toHaveBeenCalledTimes(1))
  })
})
