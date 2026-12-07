// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { attrEffect } from './attrEffect'
import { startManualClock, type ManualClock } from './frame'
import { styleValue } from './styleValue'

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

describe('attrEffect', () => {
  it('writes attributes in kebab case, from values and plain values, once per frame', () => {
    const element = document.createElement('div')
    const now = styleValue(0, { cache: createCache({ prefix: 'ae1' }) })
    const spy = vi.spyOn(element, 'setAttribute')
    attrEffect(element, { ariaValuenow: now, dataValue: 'x', dataFooBar: 2, 'aria-label': 'y' })
    clock.advance(16)
    expect(element.getAttribute('aria-valuenow')).toBe('0')
    expect(element.getAttribute('data-value')).toBe('x')
    expect(element.getAttribute('data-foo-bar')).toBe('2')
    expect(element.getAttribute('aria-label')).toBe('y')
    spy.mockClear()
    now.set(1)
    now.set(2)
    now.set(3)
    clock.advance(16)
    expect(spy.mock.calls).toEqual([['aria-valuenow', '3']])
    expect(element.hasAttribute('style')).toBe(false)
  })

  it('refuses style and every on attribute before it writes anything', () => {
    const element = document.createElement('div')
    for (const key of ['style', 'Style', 'onclick', 'onClick', 'on-click', 'onerror']) {
      expect(() => attrEffect(element, { dataOk: 1, [key]: 'x' })).toThrow(TypeError)
    }
    clock.advance(16)
    expect(element.attributes).toHaveLength(0)
  })

  it('stops with its cleanup', () => {
    const element = document.createElement('div')
    const now = styleValue(0, { cache: createCache({ prefix: 'ae2' }) })
    const stop = attrEffect(element, { dataNow: now })
    clock.advance(16)
    stop()
    now.set(9)
    clock.advance(16)
    expect(element.getAttribute('data-now')).toBe('0')
  })
})
