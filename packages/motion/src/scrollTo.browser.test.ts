import { createCache, createLazyEngine } from '@umber-style/core'
import { startManualClock, type ManualClock } from './frame'
import { scrollTo } from './scrollTo'
import { scrollVelocityValue } from './scrollVelocityValue'
import { smoothScroll } from './smoothScroll'

let clock: ManualClock
let count = 0
const nextPrefix = () => `st${++count}`

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
})

/** A page 4000 pixels high, with an element at 1500; the page has `scroll-behavior: smooth`, which a scroll of ours must not obey. */
function createPage(): HTMLElement {
  const engine = createLazyEngine({ cache: createCache({ prefix: nextPrefix() }) })
  document.documentElement.className = engine.css({ scrollBehavior: 'smooth' })
  const tall = document.createElement('div')
  tall.className = engine.css({ position: 'relative', height: 4000 })
  const target = document.createElement('div')
  target.className = engine.css({ position: 'absolute', top: 1500, height: 100, width: 100 })
  tall.append(target)
  document.body.append(tall)
  return target
}

describe('scrollTo in a real browser', () => {
  it('lands on the element, gliding over frames, in spite of a smooth scroll-behavior, with no style attribute', async () => {
    const target = createPage()
    const controls = scrollTo(target, { duration: 400, easing: 'ease-in-out', offset: -20 })
    clock.advance(16)
    clock.advance(16)
    expect(window.scrollY).toBeGreaterThan(0)
    expect(window.scrollY).toBeLessThan(1480)
    for (let frames = 0; frames < 40; frames += 1) clock.advance(16)
    await controls.finished
    expect(window.scrollY).toBe(1480)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
    document.documentElement.className = ''
  })

  it('is taken back by a wheel of the visitor', async () => {
    createPage()
    const controls = scrollTo(1500, { duration: 800 })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 10 }))
    await controls.finished
    const where = window.scrollY
    expect(where).toBeGreaterThan(0)
    expect(where).toBeLessThan(1500)
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(window.scrollY).toBe(where)
  })

  it('measures the velocity of the scroll of the page', () => {
    createPage()
    const cache = createCache({ prefix: nextPrefix() })
    const velocity = scrollVelocityValue({ cache })
    window.scrollTo({ top: 100, behavior: 'instant' })
    window.dispatchEvent(new Event('scroll'))
    clock.advance(16) // the first scroll's frame reads where to measure from
    window.scrollTo({ top: 200, behavior: 'instant' })
    clock.advance(16)
    expect(velocity.get()).toBeGreaterThan(1000)
    for (let frames = 0; frames < 80; frames += 1) clock.advance(16)
    expect(velocity.get()).toBe(0)
    velocity.destroy()
  })

  it('smooths a wheel into a glide that arrives', () => {
    createPage()
    const stop = smoothScroll()
    const wheel = new WheelEvent('wheel', { deltaY: 600, cancelable: true })
    window.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(true)
    clock.advance(16)
    expect(window.scrollY).toBeGreaterThan(0)
    expect(window.scrollY).toBeLessThan(600)
    for (let frames = 0; frames < 100; frames += 1) clock.advance(16)
    expect(window.scrollY).toBe(600)
    stop()
  })
})
