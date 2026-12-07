// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { startManualClock, type ManualClock } from './frame'
import { propEffect } from './propEffect'
import { styleValue } from './styleValue'

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

describe('propEffect', () => {
  it('writes properties of a text node and of an object from values', () => {
    const text = document.createTextNode('')
    const count = styleValue(0, { cache: createCache({ prefix: 'pe1' }) })
    const canvas = { radius: 1, label: '' }
    propEffect(text, { textContent: count })
    propEffect(canvas, { radius: 5, label: 'dot' })
    clock.advance(16)
    expect(text.textContent).toBe('0')
    expect(canvas).toEqual({ radius: 5, label: 'dot' })
    count.set(1)
    count.set(2)
    clock.advance(16)
    expect(text.textContent).toBe('2')
  })

  it('refuses style and __proto__ before it writes anything', () => {
    const element = document.createElement('div')
    const target = { size: 1 }
    expect(() => propEffect(element, { style: 'color: red' } as never)).toThrow(TypeError)
    const inputs = JSON.parse('{"size": 2, "__proto__": 3}')
    expect(() => propEffect(target, inputs)).toThrow(TypeError)
    clock.advance(16)
    expect(target.size).toBe(1)
    expect(element.hasAttribute('style')).toBe(false)
  })

  it('stops with its cleanup', () => {
    const target = { size: 1 }
    const stop = propEffect(target, { size: 4 })
    stop()
    clock.advance(16)
    expect(target.size).toBe(1)
  })
})
