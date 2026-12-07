import { createCache, createLazyEngine } from '@umber-style/core'
import { animate } from './animate'
import { startManualClock, type ManualClock } from './frame'
import { styleValue } from './styleValue'

let clock: ManualClock
let count = 0
const nextPrefix = () => `ab${++count}`

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('animate in a real browser', () => {
  it('runs the browser animation of an element, leaves no style attribute and ends on its class', async () => {
    const engine = createLazyEngine({ cache: createCache({ prefix: nextPrefix() }) })
    const element = document.createElement('div')
    element.className = engine.css({ width: 10, height: 10, opacity: 0.8 })
    document.body.appendChild(element)
    const className = element.className
    const controls = animate(element, [{ opacity: 0 }, { opacity: 1 }], {
      duration: 1000,
      easing: 'linear',
    })
    controls.pause()
    controls.time = 500
    expect(Number(getComputedStyle(element).opacity)).toBeCloseTo(0.5, 2)
    expect(element.hasAttribute('style')).toBe(false)
    controls.speed = 2
    expect(element.getAnimations()[0]?.playbackRate).toBe(2)
    controls.complete()
    await controls.finished
    expect(getComputedStyle(element).opacity).toBe('0.8')
    expect(element.hasAttribute('style')).toBe(false)
    expect(element.className).toBe(className)
  })

  it('settles finished when an element animation is stopped, and leaves the class', async () => {
    const engine = createLazyEngine({ cache: createCache({ prefix: nextPrefix() }) })
    const element = document.createElement('div')
    element.className = engine.css({ width: 10, height: 10, opacity: 0.8 })
    document.body.appendChild(element)
    const controls = animate(element, [{ opacity: 0 }, { opacity: 1 }], { duration: 1000 })
    controls.stop()
    await controls.finished
    expect(getComputedStyle(element).opacity).toBe('0.8')
  })

  it('changes the computed style of a value mid-way, with no style attribute', async () => {
    const prefix = nextPrefix()
    const cache = createCache({ prefix })
    const x = styleValue(0, { unit: 'px', cache })
    const engine = createLazyEngine({ cache })
    const element = document.createElement('div')
    element.className = engine.css({ position: 'absolute', width: 10, height: 10, left: x })
    document.body.appendChild(element)
    const controls = animate(x, 100, { duration: 100, easing: 'linear' })
    clock.advance(16)
    clock.advance(40)
    const left = Number.parseFloat(getComputedStyle(element).left)
    expect(left).toBeGreaterThan(50)
    expect(left).toBeLessThan(100)
    expect(element.hasAttribute('style')).toBe(false)
    clock.advance(40)
    clock.advance(40)
    await controls.finished
    expect(getComputedStyle(element).left).toBe('100px')
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('animates a colour value through the cascade', () => {
    const prefix = nextPrefix()
    const cache = createCache({ prefix })
    const tint = styleValue('rgb(0, 0, 0)', { cache })
    const engine = createLazyEngine({ cache })
    const element = document.createElement('div')
    element.className = engine.css({ width: 10, height: 10, color: tint })
    document.body.appendChild(element)
    const controls = animate(tint, 'rgb(255, 255, 255)', { duration: 100 })
    controls.time = 50
    const channel = Number.parseInt(getComputedStyle(element).color.split('(')[1] ?? '', 10)
    expect(channel).toBeGreaterThan(60)
    expect(channel).toBeLessThan(200)
  })
})
