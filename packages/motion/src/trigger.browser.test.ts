import { createEngine, type WebStyleObject } from '@umber-style/core'
import { cdp, userEvent } from 'vitest/browser'
import { animation } from './animation'
import { IN_VIEW_ATTRIBUTE, enterTrigger, observeInView, resetInView } from './inView'
import { on, toggle } from './trigger'

let count = 0
const nextPrefix = () => `tr${++count}`

afterEach(() => {
  resetInView()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  window.scrollTo(0, 0)
})

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Whether this Chromium has the native trigger, which the rules prefer over the observer. */
const hasNativeTrigger = CSS.supports('(timeline-trigger: --x view())')

/**
 * Answers the run time as a browser with no native trigger does, so that the handler of an enter value
 * starts the observer here too. The rules of the page are read by the browser as they are.
 */
function asWithoutNativeTrigger(): void {
  beforeEach(() => {
    vi.spyOn(CSS, 'supports').mockReturnValue(false)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })
}

describe('transition triggers in a real browser', () => {
  it('moves to the end values on hover, and back when the pointer leaves', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const element = document.createElement('button')
    element.textContent = 'hover'
    element.className = engine.css({
      opacity: 0.2,
      ...on('hover', { opacity: 1 }, { duration: 80 }),
    })
    document.body.appendChild(element)

    const style = getComputedStyle(element)
    expect(style.transitionProperty).toBe('opacity')
    expect(style.transitionDuration).toBe('0.08s')
    expect(Number(style.opacity)).toBe(0.2)
    await userEvent.hover(element)
    await wait(300)
    expect(Number(style.opacity)).toBe(1)
    await userEvent.unhover(element)
    await wait(300)
    expect(Number(style.opacity)).toBe(0.2)
  })

  it('moves to the end values on focus, which the engine writes as :focus-visible', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const element = document.createElement('button')
    element.className = engine.css({
      opacity: 0.2,
      ...on('focus', { opacity: 1 }, { duration: 80 }),
    })
    document.body.appendChild(element)
    await userEvent.tab()
    await wait(300)
    expect(document.activeElement).toBe(element)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
  })

  it('moves to the end values while toggle() has set data-on', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const element = document.createElement('div')
    element.className = engine.css({
      opacity: 0.2,
      ...on('toggle', { opacity: 1 }, { duration: 80 }),
    })
    document.body.appendChild(element)
    expect(toggle(element)).toBe(true)
    await wait(300)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
    expect(toggle(element)).toBe(false)
    await wait(300)
    expect(Number(getComputedStyle(element).opacity)).toBe(0.2)
  })
})

/** A tall page with the element far below the fold. */
function pageWith(engine: ReturnType<typeof createEngine>, className: string): HTMLElement {
  const spacer = document.createElement('div')
  spacer.className = engine.css({ height: 3000 })
  const element = document.createElement('div')
  element.className = className
  element.textContent = 'enter'
  document.body.append(spacer, element)
  return element
}

describe('enter in a real browser', () => {
  asWithoutNativeTrigger()

  it('writes the native trigger, or the held fallback where the browser has none', () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const element = document.createElement('div')
    element.className = engine.css(
      on('enter', animation({ keyframes: appear, duration: 200, reduce: 'none' }))
    )
    document.body.appendChild(element)
    const style = getComputedStyle(element)
    expect(style.animationName).toContain('appear')
    if (hasNativeTrigger) {
      expect(style.getPropertyValue('animation-trigger')).toContain('enter')
    } else {
      expect(style.animationPlayState).toBe('paused')
      expect(style.animationFillMode).toBe('backwards')
    }
  })

  it('sets the attribute when the element scrolls into view, and the animation then runs to its end', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const element = pageWith(
      engine,
      engine.css(on('enter', animation({ keyframes: appear, duration: 100, fill: 'forwards' })))
    )
    await wait(100)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
    if (!hasNativeTrigger) {
      expect(Number(getComputedStyle(element).opacity)).toBe(0)
    }
    element.scrollIntoView()
    await wait(400)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
    // Once: it is let go, so leaving does not remove the attribute.
    window.scrollTo(0, 0)
    await wait(200)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
  })

  it('with repeat, removes the attribute on leaving and plays again from the start on the next entry', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const element = pageWith(
      engine,
      engine.css(
        on('enter', animation({ keyframes: appear, duration: 100, fill: 'forwards' }), {
          repeat: true,
        })
      )
    )
    element.scrollIntoView()
    await wait(400)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
    window.scrollTo(0, 0)
    await wait(400)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
    if (!hasNativeTrigger) {
      expect(Number(getComputedStyle(element).opacity)).toBe(0)
    }
    element.scrollIntoView()
    await wait(400)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
  })

  it('picks up an element added after the rule was written', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const className = engine.css(on('enter', animation({ keyframes: appear, duration: 100 })))
    await wait(50)
    const element = pageWith(engine, className)
    element.scrollIntoView()
    await wait(300)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
  })

  it.skipIf(!hasNativeTrigger)(
    'starts the native trigger when one jump lands the element in the middle of the view',
    async () => {
      const engine = createEngine({}, { prefix: nextPrefix() })
      const appear = engine.keyframes(
        { from: { opacity: 0 }, to: { opacity: 1 } },
        { label: 'appear' }
      )
      const element = pageWith(
        engine,
        engine.css(on('enter', animation({ keyframes: appear, duration: 100, fill: 'forwards' })))
      )
      expect(getComputedStyle(element).getPropertyValue('timeline-trigger')).toContain('entry exit')
      await wait(100)
      expect(element.getAnimations()[0]?.playState).toBe('paused')
      element.scrollIntoView({ block: 'center' })
      await wait(500)
      expect(element.getAnimations()[0]?.playState).toBe('finished')
    }
  )

  it('observes a root of its own and stops', async () => {
    const stop = observeInView(document)
    stop()
    expect(typeof stop).toBe('function')
  })
})

/**
 * The fallback of `on('enter')` written with no `@supports`, so that a browser that has the native
 * trigger runs it too: the observer is started by a custom property that carries the marked value.
 */
function fallbackStyle(name: string, repeat: boolean): WebStyleObject {
  const style = on(
    'enter',
    animation({ keyframes: name, duration: 200, fill: 'forwards', reduce: 'none' }),
    { repeat }
  ) as Record<string, unknown>
  const key = Object.keys(style).find((item) => item.startsWith('@supports')) as string
  const { timelineTrigger: _a, animationTrigger: _b, [key]: fallback, ...held } = style
  return {
    ...held,
    '--umber-observer': enterTrigger('--none play-once'),
    ...(fallback as object),
  } as WebStyleObject
}

describe('the fallback of enter, run in any browser', () => {
  asWithoutNativeTrigger()

  it('holds the first keyframe until the element is in view, then plays it', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const element = pageWith(engine, engine.css(fallbackStyle(appear, false)))
    await wait(300)
    expect(Number(getComputedStyle(element).opacity)).toBe(0)
    element.scrollIntoView()
    await wait(500)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
  })

  it('with repeat, goes back to the first keyframe on leaving and plays again on the next entry', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const element = pageWith(engine, engine.css(fallbackStyle(appear, true)))
    element.scrollIntoView()
    await wait(500)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
    window.scrollTo(0, 0)
    await wait(500)
    expect(Number(getComputedStyle(element).opacity)).toBe(0)
    element.scrollIntoView()
    await wait(500)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
  })
})

/** The part of the Chrome DevTools session this file uses: the types of the session do not list its commands. */
type Session = { send(command: string, params: object): Promise<unknown> }

/** Asks the page for less motion, as the setting of the system does. */
const reduceMotion = (value: 'reduce' | 'no-preference') =>
  (cdp() as unknown as Session).send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value }],
  })

describe('reduced motion in a real browser', () => {
  afterEach(() => reduceMotion('no-preference'))

  it('lands an animation on its end state at once, though its delay and duration are long', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const element = document.createElement('div')
    element.className = engine.css(
      animation({ keyframes: appear, duration: 100000, delay: 100000, fill: 'forwards' })
    )
    document.body.appendChild(element)
    const style = getComputedStyle(element)
    await wait(50)
    expect(Number(style.opacity)).toBe(1)
    expect(style.animationDelay).toBe('100s')
    await reduceMotion('reduce')
    await wait(50)
    expect(style.animationDuration).toBe('0s')
    expect(style.animationDelay).toBe('0s')
    expect(Number(style.opacity)).toBe(1)
  })

  it('keeps the animation as it is with reduce none', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    const element = document.createElement('div')
    element.className = engine.css(
      animation({ keyframes: appear, duration: 100000, reduce: 'none' })
    )
    document.body.appendChild(element)
    await reduceMotion('reduce')
    await wait(50)
    expect(getComputedStyle(element).animationDuration).toBe('100s')
  })

  it('applies a hover at once, with no transition', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const element = document.createElement('button')
    element.className = engine.css({
      opacity: 0.2,
      ...on('hover', { opacity: 1 }, { duration: 100000 }),
    })
    document.body.appendChild(element)
    await reduceMotion('reduce')
    await userEvent.hover(element)
    await wait(100)
    expect(getComputedStyle(element).transitionProperty).toBe('none')
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
  })

  it('shows the end of an element that enters, with the fallback or the native trigger', async () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const appear = engine.keyframes(
      { from: { opacity: 0 }, to: { opacity: 1 } },
      { label: 'appear' }
    )
    await reduceMotion('reduce')
    const element = pageWith(
      engine,
      engine.css(on('enter', animation({ keyframes: appear, duration: 100000, delay: 5000 })))
    )
    await wait(100)
    // Out of view, and the animation has already landed on its end.
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
  })
})

/** What the engine hands to the cache when it writes an enter rule that is already in the page: the handler, asked for `&` alone. */
function hydrate(): void {
  const value = enterTrigger('--none play-once') as never as {
    handler: { declaration: (property: string, value: unknown, selector: string) => unknown }
  }
  value.handler.declaration('animation-trigger', value, '&')
}

describe('the fallback of enter on a page whose CSS came from the server', () => {
  asWithoutNativeTrigger()

  /** The rules a server wrote into the first HTML, written without the `@supports` that only a browser with no native trigger applies. */
  function serverPage(repeat: boolean): HTMLElement {
    const style = document.createElement('style')
    style.textContent = `
      @keyframes ssr-appear { from { opacity: 0 } to { opacity: 1 } }
      .ssr-enter { animation: ssr-appear 100ms forwards; animation-fill-mode: both; animation-play-state: paused; }
      @media all {
        .ssr-enter[data-umber-in-view] { animation-play-state: running; ${repeat ? '--umber-enter: repeat;' : ''} }
      }
    `
    document.head.appendChild(style)
    const spacer = document.createElement('div')
    spacer.className = 'ssr-spacer'
    const gap = document.createElement('style')
    gap.textContent = '.ssr-spacer { height: 3000px; }'
    document.head.appendChild(gap)
    const element = document.createElement('div')
    element.className = 'ssr-enter'
    element.textContent = 'enter'
    document.body.append(spacer, element)
    return element
  }

  it('finds the element from the stylesheet when hydration only asks for `&`, and plays it on entry', async () => {
    const element = serverPage(false)
    await wait(200)
    expect(Number(getComputedStyle(element).opacity)).toBe(0)
    hydrate()
    await wait(50)
    element.scrollIntoView({ block: 'center' })
    await wait(500)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(Number(getComputedStyle(element).opacity)).toBe(1)
  })

  it('reads repeat from the stylesheet: the attribute goes when the element leaves', async () => {
    const element = serverPage(true)
    observeInView()
    element.scrollIntoView({ block: 'center' })
    await wait(400)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    window.scrollTo(0, 0)
    await wait(400)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
  })

  it('finds a stylesheet that is added after the runtime has started', async () => {
    observeInView()
    const element = serverPage(false)
    await wait(50)
    element.scrollIntoView({ block: 'center' })
    await wait(400)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
  })
})
