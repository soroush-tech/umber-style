// readme start
import { animation, scroll } from '@umber-style/motion'
import { css, keyframes } from '@umber-style/css'

const grow = keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } })

// A reading-progress bar: the scroll of the page sets the pace, not a clock.
const bar = css({
  position: 'fixed',
  insetBlockStart: 0,
  insetInline: 0,
  transformOrigin: 'left',
  ...animation({ keyframes: grow, timeline: scroll({ source: 'root' }), fill: 'both' }),
})
// readme end

it('plays the animation over the scroll of the root, and rests on the end state for reduced motion', () => {
  expect(bar).toMatch(/^css-/)
  const rules = document.head.textContent
  expect(rules).toContain('animation-timeline:scroll(root)')
  expect(rules).toContain('animation-duration:auto')
  expect(rules).toContain('@media (prefers-reduced-motion: reduce)')
})
