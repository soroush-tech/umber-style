import { createCache, createLazyEngine } from '@umber-style/core'
import { press } from './press'

let count = 0
const stops: (() => void)[] = []

/** `press`, with the cleanup kept for the end of the test. */
const watch: typeof press = (...args) => {
  const stop = press(...args)
  stops.push(stop)
  return stop
}

afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** A button at the top left of the page, 100 by 50. */
function createButton(): HTMLButtonElement {
  const engine = createLazyEngine({ cache: createCache({ prefix: `pr${++count}` }) })
  const button = document.createElement('button')
  button.className = engine.css({ position: 'absolute', top: 0, left: 0, width: 100, height: 50 })
  document.body.append(button)
  return button
}

/** Sends a pointer event of `type` at (`x`, `y`) of the page: down on the button, up and cancel on the window. */
function send(target: EventTarget, type: string, x: number, y: number): void {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, clientX: x, clientY: y })
  )
}

describe('press in a real browser', () => {
  it('starts only after the hold, on real frames, and ends inside as not cancelled', async () => {
    const button = createButton()
    const end = vi.fn()
    const start = vi.fn(() => end)
    watch(button, start, { hold: 100 })
    send(button, 'pointerdown', 10, 10)
    await wait(40)
    expect(start).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
    send(window, 'pointerup', 20, 20)
    expect(end).toHaveBeenCalledWith(button, expect.any(PointerEvent), { isCancelled: false })
  })

  it('calls nothing for a press released before the hold, and cancels one released outside', async () => {
    const button = createButton()
    const end = vi.fn()
    const start = vi.fn(() => end)
    watch(button, start, { hold: 100 })
    send(button, 'pointerdown', 10, 10)
    send(window, 'pointerup', 10, 10)
    await wait(250)
    expect(start).not.toHaveBeenCalled()
    send(button, 'pointerdown', 10, 10)
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
    send(window, 'pointerup', 400, 400)
    expect(end).toHaveBeenCalledWith(button, expect.any(PointerEvent), { isCancelled: true })
  })
})
