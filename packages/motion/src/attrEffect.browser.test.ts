import { createCache } from '@umber-style/core'
import { attrEffect } from './attrEffect'
import { styleValue } from './styleValue'

let count = 0

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** Resolves after the next frame has run. */
const nextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  )

describe('attrEffect in a real browser', () => {
  it('writes aria-valuenow once per frame however many times the value changed, with no style attribute', async () => {
    const element = document.createElement('div')
    document.body.append(element)
    const now = styleValue(0, { cache: createCache({ prefix: `ar${++count}` }) })
    const stop = attrEffect(element, { role: 'progressbar', ariaValuenow: now })
    await nextFrame()
    expect(element.getAttribute('aria-valuenow')).toBe('0')
    const spy = vi.spyOn(element, 'setAttribute')
    now.set(10)
    now.set(20)
    now.set(30)
    await nextFrame()
    expect(spy.mock.calls).toEqual([['aria-valuenow', '30']])
    expect(element.getAttribute('aria-valuenow')).toBe('30')
    expect(element.hasAttribute('style')).toBe(false)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
    stop()
  })
})
