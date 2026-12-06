/** `value` as a CSS number: JavaScript's own spelling, which already writes negative zero as `0`. */
export function formatNumber(value: number): string {
  return String(value)
}

/**
 * A number as authored, without the float noise that scaling leaves: rounded to 12 significant
 * digits, then written by `formatNumber`. `0.07 * 100` is `7.000000000000001`; this writes `7`.
 */
export function formatExact(value: number): string {
  return formatNumber(Number(value.toPrecision(12)))
}

/**
 * A number out of the sampler, at 5 decimals. A tie rounds towards positive infinity (as `toFixed`
 * does), which a sampled ramp meets on every stop of a power-of-two grid.
 */
export function formatSampled(value: number): string {
  return formatNumber(Math.floor(value * 100000 + 0.5) / 100000)
}
