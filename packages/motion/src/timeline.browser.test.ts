import { createEngine } from '@umber-style/core'
import { animation } from './animation'
import { spring } from './easingValues'
import { viewTimeline } from './timeline'

let count = 0
const nextPrefix = () => `mo${++count}`

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  window.scrollTo(0, 0)
})

/** Two frames: the scroll position is read by the animation on the frame after the scroll. */
const settle = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })

/** Firefox 141 and WebKit 18.2 have no scroll-driven animations. */
const hasViewTimeline = CSS.supports('view-timeline-name', '--x')

describe('motion in a real browser', () => {
  it.skipIf(!hasViewTimeline)(
    'runs a heading by the named view timeline of its section: its style follows the scroll',
    async () => {
      const engine = createEngine({}, { prefix: nextPrefix() })
      const appear = engine.keyframes(
        {
          from: { opacity: 0, transform: 'translateY(100px)' },
          to: { opacity: 1, transform: 'none' },
        },
        { label: 'appear' }
      )
      const section = document.createElement('section')
      section.className = engine.css({
        position: 'relative',
        height: 3000,
        marginTop: 2000,
        marginBottom: 1000,
        ...viewTimeline('--section'),
      })
      const heading = document.createElement('h2')
      heading.className = engine.css({
        margin: 0,
        ...animation({
          keyframes: appear,
          fill: 'both',
          timeline: '--section',
          range: { start: 'entry-crossing 0%', end: 'exit-crossing 100%' },
        }),
      })
      section.appendChild(heading)
      document.body.appendChild(section)

      const style = getComputedStyle(heading)
      expect(style.animationTimeline).toBe('--section')
      // Chromium serialises the default percentage of a name away.
      expect(style.animationRangeStart).toBe('entry-crossing')
      expect(style.animationRangeEnd).toBe('exit-crossing')

      // Before the section enters, the fill holds the first keyframe.
      await settle()
      expect(Number(style.opacity)).toBe(0)

      window.scrollTo(0, 2500)
      await settle()
      const early = { opacity: Number(style.opacity), transform: style.transform }
      window.scrollTo(0, 4200)
      await settle()
      const late = { opacity: Number(style.opacity), transform: style.transform }

      expect(early.opacity).toBeGreaterThan(0)
      expect(early.opacity).toBeLessThan(1)
      expect(late.opacity).toBeGreaterThan(early.opacity)
      expect(early.transform).not.toBe('none')
      expect(late.transform).not.toBe(early.transform)
    }
  )

  it('takes a sampled spring as its timing function, which the browser computes as the same linear() text', () => {
    const engine = createEngine({}, { prefix: nextPrefix() })
    const easing = spring({ stiffness: 170, damping: 26, mass: 1 })
    const element = document.createElement('div')
    element.className = engine.css({ animationTimingFunction: easing })
    document.body.appendChild(element)

    const computed = getComputedStyle(element).animationTimingFunction
    expect(easing).toMatch(/^linear\(/)
    expect(computed).toMatch(/^linear\(/)
    const numbers = (text: string) => text.match(/-?\d*\.?\d+(?:e-?\d+)?/g)?.map(Number)
    // The browser writes its percentages with four decimals.
    const given = numbers(easing) ?? []
    const computedNumbers = numbers(computed) ?? []
    expect(computedNumbers).toHaveLength(given.length)
    computedNumbers.forEach((value, index) => expect(value).toBeCloseTo(given[index] ?? NaN, 3))
  })
})
