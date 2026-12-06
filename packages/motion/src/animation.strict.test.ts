// The strict style types, switched on for the whole program that compiles this file
// (tsconfig.strict.json): every style the builders return spreads into a strict style.
import { type WebStyleObject } from '@umber-style/core'
import { animation, animations } from './animation'
import { scroll, scrollTimeline, timelineScope, view, viewTimeline } from './timeline'
import { transition, transitions } from './transition'

declare module '@umber-style/core' {
  interface StyleTypeOptions {
    isStrict: true
  }
}

describe('the builders in the strict style types', () => {
  it('spread into a strict style', () => {
    const style: WebStyleObject = {
      ...animation({
        keyframes: 'k',
        timeline: view({ axis: 'x' }),
        range: { start: 'entry 0%', end: 'exit 100%' },
        composition: 'add',
      }),
      ...viewTimeline('--section', { axis: 'x', inset: '10px' }),
      ...scrollTimeline('--list', { axis: 'inline' }),
      ...timelineScope('--section', '--list'),
      ...transition({ property: 'opacity', duration: 200, delay: 10 }),
      '&::before': {
        ...animations([
          animation({ keyframes: 'a', duration: 1, timeline: scroll({ source: 'root' }) }),
          animation({ keyframes: 'b', duration: 'var(--d)', delay: 'var(--w)' }),
        ]),
        ...transitions([transition({ duration: 1 })]),
      },
    }
    expect(Object.keys(style)).toContain('animationRangeStart')
  })
})
