import type { Easing } from './easing'
import { evaluate } from './evaluate'
import { formatExact } from './number'

/** `value` held between `min` and `max`. */
export function clamp(min: number, max: number, value: number): number {
  return Math.min(Math.max(value, min), max)
}

/**
 * How far `value` is from `from` towards `to`: 0 at `from`, 1 at `to`, outside 0..1 beyond them. When
 * the ends are equal it is a step: 0 below them, 1 at them and above.
 */
export function progress(from: number, to: number, value: number): number {
  if (from === to) {
    return value >= to ? 1 : 0
  }
  return (value - from) / (to - from)
}

/** `value` folded into `[min, max)`: a value past `max` comes back around from `min`, below `min` from `max`. */
export function wrap(min: number, max: number, value: number): number {
  const size = max - min
  return min + ((((value - min) % size) + size) % size)
}

/** A colour in sRGB: `r`, `g` and `b` in 0..255, `a` in 0..1. */
interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

/** A colour in Oklab with its alpha. */
interface Oklab {
  l: number
  a: number
  b: number
  alpha: number
}

const HEX_PATTERN = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const FUNCTION_PATTERN = /^(rgba?|hsla?)\((.*)\)$/i
const NUMBER_PATTERN = /-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi

/** A word as a number, or as a fraction of `whole` when it ends in `%`. `NaN` when it is neither. */
function readComponent(word: string, whole: number): number {
  return word.endsWith('%') ? (Number(word.slice(0, -1)) / 100) * whole : Number(word)
}

/** The sRGB colour of hsl components (`hue` in degrees, `saturation` and `lightness` in 0..1). */
function fromHsl(hue: number, saturation: number, lightness: number): [number, number, number] {
  const chroma = saturation * Math.min(lightness, 1 - lightness)
  const channel = (offset: number): number => {
    const sector = (offset + hue / 30) % 12
    return lightness - chroma * Math.max(Math.min(sector - 3, 9 - sector, 1), -1)
  }
  return [channel(0) * 255, channel(8) * 255, channel(4) * 255]
}

/** A colour written as hex, `rgb()`, `rgba()`, `hsl()` or `hsla()`, or `undefined` for other text. */
function readColor(text: string): Rgba | undefined {
  const value = text.trim()
  const hex = HEX_PATTERN.exec(value)?.[1]
  if (hex !== undefined) {
    const full = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join('') : hex
    const pairs = (full.match(/../g) as string[]).map((pair) => Number.parseInt(pair, 16))
    const [r, g, b] = pairs as [number, number, number]
    return { r, g, b, a: (pairs[3] ?? 255) / 255 }
  }
  const call = FUNCTION_PATTERN.exec(value)
  if (call === null) {
    return undefined
  }
  const words = (call[2] as string).split(/[\s,/]+/).filter((word) => word !== '')
  if (words.length < 3 || words.length > 4) {
    return undefined
  }
  const [first, second, third] = words as [string, string, string]
  const a = readComponent(words[3] ?? '1', 1)
  const isHsl = (call[1] as string).toLowerCase().startsWith('hsl')
  const components = isHsl
    ? fromHsl(Number(first.replace(/deg$/i, '')), readComponent(second, 1), readComponent(third, 1))
    : [first, second, third].map((word) => readComponent(word, 255))
  const [r, g, b] = components as [number, number, number]
  return [r, g, b, a].every(Number.isFinite) ? { r, g, b, a: clamp(0, 1, a) } : undefined
}

const toLinear = (channel: number): number => {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

const fromLinear = (value: number): number =>
  255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055)

/** sRGB to Oklab, with the matrices of Bjorn Ottosson's definition. */
function toOklab({ r, g, b, a }: Rgba): Oklab {
  const [red, green, blue] = [toLinear(r), toLinear(g), toLinear(b)] as [number, number, number]
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return {
    l: 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    a: 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    b: 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
    alpha: a,
  }
}

/** Oklab back to sRGB channels in 0..255, not yet clamped. */
function fromOklab({ l, a, b }: Oklab): [number, number, number] {
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    fromLinear(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
    fromLinear(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
    fromLinear(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short),
  ]
}

/** Two colours mixed in Oklab, premultiplied by alpha, written as `rgb()` or, when translucent, `rgba()`. */
function mixColors(from: Rgba, to: Rgba, amount: number): string {
  const [start, end] = [toOklab(from), toOklab(to)]
  const alpha = clamp(0, 1, start.alpha + (end.alpha - start.alpha) * amount)
  const along = (a: number, b: number): number =>
    alpha === 0 ? 0 : (a * start.alpha + (b * end.alpha - a * start.alpha) * amount) / alpha
  const [r, g, b] = fromOklab({
    l: along(start.l, end.l),
    a: along(start.a, end.a),
    b: along(start.b, end.b),
    alpha,
  }).map((channel) => Math.round(clamp(0, 255, channel))) as [number, number, number]
  return alpha === 1
    ? `rgb(${r}, ${g}, ${b})`
    : `rgba(${r}, ${g}, ${b}, ${formatExact(Math.round(alpha * 1000) / 1000)})`
}

/** Two strings with the same text around their numbers, mixed number by number. */
function mixNumberLists(from: string, to: string, amount: number): string {
  const template = (text: string): string => text.replace(NUMBER_PATTERN, '#')
  if (template(from) !== template(to)) {
    throw new TypeError(`Cannot mix "${from}" with "${to}": the text around their numbers differs`)
  }
  const ends = (to.match(NUMBER_PATTERN) ?? []).map(Number)
  let index = 0
  return from.replace(NUMBER_PATTERN, (start) => {
    const end = ends[index] as number
    index += 1
    return formatExact(Number(start) + (end - Number(start)) * amount)
  })
}

function mixValue(from: number | string, to: number | string, amount: number): number | string {
  if (typeof from === 'number' && typeof to === 'number') {
    return from + (to - from) * amount
  }
  if (typeof from !== 'string' || typeof to !== 'string') {
    throw new TypeError('Cannot mix a number with a string')
  }
  const [fromColor, toColor] = [readColor(from), readColor(to)]
  return fromColor !== undefined && toColor !== undefined
    ? mixColors(fromColor, toColor, amount)
    : mixNumberLists(from, to, amount)
}

/**
 * The value `amount` of the way from `from` to `to` (0 is `from`, 1 is `to`; outside 0..1 it
 * extrapolates, except that colour channels stay in range).
 *
 * Numbers mix linearly. Strings mix number by number when the text around the numbers is the same:
 * a length with one unit (`'10px'` to `'20px'`), percentages, lists (`'0px 10px'` to `'4px 20px'`).
 * Two colours (hex, `rgb()`, `hsl()`) mix in Oklab and are written as `rgb()` or `rgba()`. Anything
 * else throws a `TypeError`.
 */
export function mix(from: number, to: number, amount: number): number
export function mix(from: string, to: string, amount: number): string
export function mix(from: number | string, to: number | string, amount: number): number | string {
  return mixValue(from, to, amount)
}

/** How `interpolate` maps a value. */
export interface InterpolateOptions {
  /** Whether a value outside the input range stays at the nearest end of the output range. Default `true`. */
  clamp?: boolean
  /** Shapes the progress inside each segment: a function of 0..1, an easing or CSS easing text. */
  ease?: Easing | string | ((progress: number) => number)
}

/**
 * A function that maps a value in `inRange` onto `outRange`: piecewise between the stops, which
 * ascend and match the output stops one to one (at least two). An output of numbers gives numbers;
 * an output of strings gives strings, mixed as `mix` does. A `RangeError` for ranges that do not
 * pair up.
 */
export function interpolate(
  inRange: number[],
  outRange: number[],
  options?: InterpolateOptions
): (value: number) => number
export function interpolate(
  inRange: number[],
  outRange: string[],
  options?: InterpolateOptions
): (value: number) => string
export function interpolate(
  inRange: number[],
  outRange: (number | string)[],
  options: InterpolateOptions = {}
): (value: number) => number | string {
  if (inRange.length < 2 || inRange.length !== outRange.length) {
    throw new RangeError('interpolate needs two or more stops, the same number in and out')
  }
  const { clamp: isClamped = true, ease } = options
  const shape =
    typeof ease === 'string' || typeof ease === 'object' ? (t: number) => evaluate(ease, t) : ease
  const last = inRange.length - 2
  return (value) => {
    let index = 0
    while (index < last && value > (inRange[index + 1] as number)) {
      index += 1
    }
    const along = progress(inRange[index] as number, inRange[index + 1] as number, value)
    const amount = isClamped ? clamp(0, 1, along) : along
    const eased = shape !== undefined && amount >= 0 && amount <= 1 ? shape(amount) : amount
    return mixValue(
      outRange[index] as number | string,
      outRange[index + 1] as number | string,
      eased
    )
  }
}
