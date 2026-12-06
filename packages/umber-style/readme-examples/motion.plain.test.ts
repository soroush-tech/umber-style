// readme start
import { css, keyframes } from '@umber-style/css'
import { hold } from '@umber-style/motion'

// A cursor that blinks: each step holds its value until the next one, with no tween between them.
const blink = keyframes({ '0%': { opacity: 1 }, '50%': { opacity: 0 } })

const cursor = css({
  animationName: blink,
  animationDuration: '1s',
  animationIterationCount: 'infinite',
  animationTimingFunction: hold,
})
// readme end

it('puts the easing into the class as it is', () => {
  expect(hold).toBe('steps(1, end)')
  expect(cursor).toMatch(/^css-/)
  expect(document.head.textContent).toContain(`animation-name:${blink}`)
  expect(document.head.textContent).toContain('animation-timing-function:steps(1, end)')
})
