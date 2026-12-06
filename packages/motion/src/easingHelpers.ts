import type { Easing } from './easing'
import { fromCss } from './easingCss'
import { cubicBezier } from './easingValues'
import { evaluate } from './evaluate'
import { formatSampled } from './number'
import { easeInBack } from './presets'
import { sampleLinear } from './sampleLinear'

/** The results, by helper and input: the same call is the same string, and the sampling is done once. */
const memo = new Map<string, string>()

/** The `linear()` ramp of `at`, a function of progress, sampled by the same sampler as the physics kinds. */
function sampled(key: string, at: (t: number) => number, breaks: number[]): string {
  let css = memo.get(key)
  if (css === undefined) {
    const stops = sampleLinear({ at, breaks, cycles: 0 }).map(
      ([time, value]) => `${formatSampled(value)} ${formatSampled(time * 100)}%`
    )
    css = `linear(${stops.join(', ')})`
    memo.set(key, css)
  }
  return css
}

function parse(css: string): Easing {
  const easing = fromCss(css)
  if (easing === undefined) {
    throw new RangeError(`Not an easing: ${css}`)
  }
  return easing
}

/**
 * The easing played backwards: `1 - e(1 - t)`. A cubic bezier stays a cubic bezier, with its control
 * points turned about the centre, `(1-x2, 1-y2, 1-x1, 1-y1)`; any other easing is sampled into a
 * `linear()` ramp. Text that is not an easing throws a `RangeError`.
 */
export function reverseEasing(css: string): string {
  const easing = parse(css)
  if (easing.kind === 'bezier') {
    const { x1, y1, x2, y2 } = easing
    return cubicBezier(1 - x2, 1 - y2, 1 - x1, 1 - y1)
  }
  return sampled(`reverse:${css}`, (t) => 1 - evaluate(easing, 1 - t), [])
}

/**
 * An in-easing made in-out: the first half is `e(2t) / 2`, the second `1 - e(2 - 2t) / 2`, sampled
 * into a `linear()` ramp. Text that is not an easing throws a `RangeError`.
 */
export function mirrorEasing(css: string): string {
  const easing = parse(css)
  return sampled(
    `mirror:${css}`,
    (t) => (t < 0.5 ? evaluate(easing, 2 * t) / 2 : 1 - evaluate(easing, 2 - 2 * t) / 2),
    [0.5]
  )
}

/**
 * The curve that pulls back first, then overshoots in on an exponential:
 * `t < 0.5 ? 0.5 * backIn(2t) : 0.5 * (2 - 2^(-10(2t-1)))`, with `backIn` the `easeInBack` curve.
 * It is pinned at 1 at the end, where the formula stops 0.001 short, and sampled into a `linear()` ramp.
 */
export const anticipate = sampled(
  'anticipate',
  (t) => {
    if (t >= 1) return 1
    if (t < 0.5) return 0.5 * evaluate(easeInBack, 2 * t)
    return 0.5 * (2 - 2 ** (-10 * (2 * t - 1)))
  },
  [0.5]
)
