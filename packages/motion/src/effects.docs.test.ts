// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import {
  attrEffect,
  createEffect,
  delay,
  hover,
  inView,
  pipe,
  press,
  propEffect,
  resize,
  scope,
  scrollInfo,
  snap,
  startManualClock,
  styleValue,
  type ManualClock,
} from './index'

// The examples of attrEffect.docs.md, hover.docs.md and scope.docs.md. Each region is copied into the page as it is.

class FakeObserver {
  static last: FakeObserver | undefined
  constructor(readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    FakeObserver.last = this
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

let clock: ManualClock
let count = 0
let cache = createCache({ prefix: 'ef0' })

beforeEach(() => {
  clock = startManualClock()
  cache = createCache({ prefix: `ef${++count}` })
  vi.stubGlobal('IntersectionObserver', FakeObserver)
})

afterEach(() => {
  clock.stop()
  vi.unstubAllGlobals()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('the examples of effects and listeners', () => {
  it('writes attributes and properties from values', () => {
    const bar = document.createElement('div')
    const label = document.createTextNode('')
    document.body.append(bar, label)
    // region: effects
    const percent = styleValue(0, { cache })
    const stopAttrs = attrEffect(bar, { role: 'progressbar', ariaValuenow: percent })
    const stopText = propEffect(label, { textContent: percent })
    percent.set(40) // one write of each in the next frame, however many times it changes
    // endregion: effects
    clock.advance(16)
    expect(bar.getAttribute('aria-valuenow')).toBe('40')
    expect(bar.getAttribute('role')).toBe('progressbar')
    expect(label.textContent).toBe('40')
    stopAttrs()
    stopText()
  })

  it('makes an effect of your own, and refuses style', () => {
    const written: string[] = []
    // region: create-effect
    const logEffect = createEffect<string[]>((log, key, value) => {
      log.push(`${key}=${value}`)
    })
    const stopLog = logEffect(written, { size: styleValue(3, { cache }), kind: 'dot' })
    // attrEffect(bar, { style: 'color: red' }) and { onclick: '...' } are a TypeError
    // endregion: create-effect
    clock.advance(16)
    expect(written).toEqual(['size=3', 'kind=dot'])
    expect(() => attrEffect(document.body, { style: 'color: red' })).toThrow(TypeError)
    stopLog()
  })

  it('listens to hover and press', () => {
    const card = document.createElement('button')
    document.body.append(card)
    const seen: string[] = []
    // region: hover-press
    const stopHover = hover(card, () => {
      seen.push('hover')
      return () => seen.push('unhover')
    })
    const stopPress = press(
      card,
      () => {
        seen.push('press')
        return (_element, _event, { isCancelled }) => seen.push(isCancelled ? 'cancel' : 'release')
      },
      { hold: 200 } // starts after 200 ms of holding; { count: 2 } is a double press
    )
    // endregion: hover-press
    card.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    card.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
    card.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, isPrimary: true }))
    for (let frames = 0; frames < 15; frames += 1) clock.advance(16)
    card.getBoundingClientRect = () => new DOMRect(0, 0, 10, 10)
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 5, clientY: 5 }))
    expect(seen).toEqual(['hover', 'unhover', 'press', 'release'])
    stopHover()
    stopPress()
  })

  it('listens to the view, the scroll and the size', () => {
    const section = document.createElement('section')
    document.body.append(section)
    const seen: string[] = []
    // region: view-scroll-resize
    const stopView = inView(
      section,
      () => {
        seen.push('in')
        return () => seen.push('out')
      },
      { amount: 0.5, margin: '-10% 0px' }
    )
    const stopScroll = scrollInfo(({ y }) => seen.push(`${Math.round(y.progress * 100)}%`))
    const stopSize = resize(section, ({ width }) => seen.push(`${width}px`))
    // endregion: view-scroll-resize
    FakeObserver.last?.callback([{ target: section, isIntersecting: true, intersectionRatio: 0.6 }])
    expect(seen).toEqual(['in'])
    stopView()
    stopScroll()
    stopSize()
  })

  it('ends everything made in a scope, and composes small helpers', () => {
    const box = document.createElement('div')
    document.body.append(box)
    let timer = 0
    // region: scope
    const stop = scope(() => {
      const open = styleValue(0, { cache }) // destroyed with the scope
      attrEffect(box, { ariaExpanded: open })
      hover(box, () => {
        open.set(1)
        return () => open.set(0)
      })
      delay(() => open.set(1), 1000) // cancelled with the scope
    })
    // ...later: stop() ends the value, the effect, the listener and the delay
    // endregion: scope
    stop()
    // region: helpers
    const toStep = pipe(snap(10), (value: number) => `${value}px`)
    toStep(47) // '50px'
    snap([0, 25, 100])(60) // 25
    delay(() => (timer += 1), 100) // after 100 ms of frames; returns its cancel
    // endregion: helpers
    expect(toStep(47)).toBe('50px')
    expect(snap([0, 25, 100])(60)).toBe(25)
    for (let frames = 0; frames < 8; frames += 1) clock.advance(16)
    expect(timer).toBe(1)
  })
})
