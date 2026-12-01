import type { CachePlugin, MarkedValue, PluginDeclaration } from '@umber-style/core'
import { flipBackgroundPosition } from './background'
import { flipCursor } from './cursor'
import { flipEdge } from './edges'
import { flipFourValues } from './fourValues'
import { swapKeywords } from './keywords'
import { flipRadius } from './radius'
import { flipShadow } from './shadows'
import { flipTranslate, flipTranslateProperty } from './translate'
import { flipUrls } from './urls'

export type { CachePlugin } from '@umber-style/core'
export { dir, type DirValues } from './dir'

/** The condition of a declaration as it is written, for left to right. */
const LTR = ':dir(ltr)'
/** The condition of a declaration flipped, for right to left. */
const RTL = ':dir(rtl)'

/** Which kinds of declaration `rtl` flips: each switch is on by default, except `urls`. */
export interface RtlOptions {
  /** `margin-left` and `margin-right`, and the second and fourth of four values of `margin`. Default true. */
  margin?: boolean
  /** `padding-left` and `padding-right`, and the second and fourth of four values of `padding`. Default true. */
  padding?: boolean
  /** The properties `left` and `right`, and the second and fourth of four values of `inset`. Default true. */
  inset?: boolean
  /** `border-left` and `border-right` with their `-width`, `-color` and `-style`, and four values of `border-width`, `border-color` and `border-style`. Default true. */
  border?: boolean
  /** The corners `border-top-left-radius` and the like, and the corners of `border-radius`, both axes of the `a / b` form. Default true. */
  borderRadius?: boolean
  /** `left` and `right` in `float` and `clear`. Default true. */
  float?: boolean
  /** `left` and `right` in `text-align`. Default true. */
  textAlign?: boolean
  /** `ltr` and `rtl` in `direction`. Default true. */
  direction?: boolean
  /** The horizontal offset of each shadow of `box-shadow`. Default true. */
  boxShadow?: boolean
  /** The horizontal offset of each shadow of `text-shadow`. Default true. */
  textShadow?: boolean
  /** The argument of `translateX()` and the horizontal argument of `translate()` and `translate3d()` in `transform`, and the first value of the `translate` property. Default true. */
  translateX?: boolean
  /** `left`, `right` and the horizontal percentage of `background-position` and `background-position-x`. Default true. */
  backgroundPosition?: boolean
  /** `e-resize` and `w-resize`, `ne-resize` and `nw-resize`, `se-resize` and `sw-resize`, `nesw-resize` and `nwse-resize` in `cursor`. Default true. */
  cursor?: boolean
  /** The words `left`, `right`, `ltr` and `rtl` in the address of a `url()`, in any declaration. Default false. */
  urls?: boolean
}

/** The value of each switch when it is not given. */
const DEFAULTS: Required<RtlOptions> = {
  margin: true,
  padding: true,
  inset: true,
  border: true,
  borderRadius: true,
  float: true,
  textAlign: true,
  direction: true,
  boxShadow: true,
  textShadow: true,
  translateX: true,
  backgroundPosition: true,
  cursor: true,
  urls: false,
}

/** What a rule makes of a declaration: the property and the value to write. */
type Flip = (property: string, value: string) => [string, string]

/** The declaration of the property of the other side, with the same value. */
const renameEdge: Flip = (property, value) => [flipEdge(property), value]

/** A rule that flips the value of a declaration with `flip`, and keeps its property. */
const flipValue =
  (flip: (value: string) => string): Flip =>
  (property, value) => [property, flip(value)]

const fourValues = flipValue(flipFourValues)
const leftRight = flipValue((value) => swapKeywords(value, 'left', 'right'))
const shadow = flipValue(flipShadow)
const backgroundPosition = flipValue(flipBackgroundPosition)

/** The rule of each property that has one, and the switch that turns it on. */
const RULES = new Map<string, readonly [keyof RtlOptions, Flip]>([
  ['margin-left', ['margin', renameEdge]],
  ['margin-right', ['margin', renameEdge]],
  ['margin', ['margin', fourValues]],
  ['padding-left', ['padding', renameEdge]],
  ['padding-right', ['padding', renameEdge]],
  ['padding', ['padding', fourValues]],
  ['left', ['inset', renameEdge]],
  ['right', ['inset', renameEdge]],
  ['inset', ['inset', fourValues]],
  ['border-left', ['border', renameEdge]],
  ['border-right', ['border', renameEdge]],
  ['border-left-width', ['border', renameEdge]],
  ['border-right-width', ['border', renameEdge]],
  ['border-left-color', ['border', renameEdge]],
  ['border-right-color', ['border', renameEdge]],
  ['border-left-style', ['border', renameEdge]],
  ['border-right-style', ['border', renameEdge]],
  ['border-width', ['border', fourValues]],
  ['border-color', ['border', fourValues]],
  ['border-style', ['border', fourValues]],
  ['border-top-left-radius', ['borderRadius', renameEdge]],
  ['border-top-right-radius', ['borderRadius', renameEdge]],
  ['border-bottom-left-radius', ['borderRadius', renameEdge]],
  ['border-bottom-right-radius', ['borderRadius', renameEdge]],
  ['border-radius', ['borderRadius', flipValue(flipRadius)]],
  ['float', ['float', leftRight]],
  ['clear', ['float', leftRight]],
  ['text-align', ['textAlign', leftRight]],
  ['direction', ['direction', flipValue((value) => swapKeywords(value, 'ltr', 'rtl'))]],
  ['box-shadow', ['boxShadow', shadow]],
  ['text-shadow', ['textShadow', shadow]],
  ['transform', ['translateX', flipValue(flipTranslate)]],
  ['translate', ['translateX', flipValue(flipTranslateProperty)]],
  ['background-position', ['backgroundPosition', backgroundPosition]],
  ['background-position-x', ['backgroundPosition', backgroundPosition]],
  ['cursor', ['cursor', flipValue(flipCursor)]],
])

/** The name of the plugin: `rtl`, followed by each switch that differs from its default, so that a stamp tells two settings apart. */
function createName(switches: Required<RtlOptions>): string {
  const changed = (Object.keys(DEFAULTS) as (keyof RtlOptions)[])
    .filter((key) => switches[key] !== DEFAULTS[key])
    .map((key) => `${key}=${switches[key]}`)
  return changed.length === 0 ? 'rtl' : `rtl:${changed.join(',')}`
}

/** The declarations of a `dir()` value: each side it has, under its own condition, as it was given. */
function toSides(property: string, value: MarkedValue<string>): PluginDeclaration[] {
  const { ltr, rtl: right } = value.values
  const sides: PluginDeclaration[] = []
  if (ltr !== undefined) sides.push([property, ltr, LTR])
  if (right !== undefined) sides.push([property, right, RTL])
  return sides
}

/**
 * The plugin of the default style (`configure({ plugins: [rtl()] })`) that writes both directions of a
 * style in one class: a declaration that has a side is written as it is under `:dir(ltr)` and for the
 * other side under `:dir(rtl)` (`margin-left` is `margin-right`, never a logical property), and a value
 * that names or measures a side is written for the other one; `@supports not selector(:dir(ltr))` gives
 * the left-to-right declarations to a browser without `:dir()`. A `dir()` value is written as it is given,
 * each side under its own condition. Logical properties, the values `start` and `end`, vertical values and
 * unknown properties are left as they are. `options` turns kinds off (or `urls` on).
 */
export function rtl(options: RtlOptions = {}): CachePlugin {
  // A switch given as undefined is not given: it keeps its default.
  const switches = { ...DEFAULTS }
  for (const key of Object.keys(DEFAULTS) as (keyof RtlOptions)[]) {
    switches[key] = options[key] ?? DEFAULTS[key]
  }
  return {
    name: createName(switches),
    conditions: [LTR, RTL],
    fallback: `@supports not selector(${LTR})`,
    declaration(property, value) {
      if (typeof value !== 'string')
        return value.mark === 'dir' ? toSides(property, value) : undefined
      const rule = RULES.get(property)
      const isRuled = rule !== undefined && switches[rule[0]]
      const [name, flipped] = isRuled ? rule[1](property, value) : [property, value]
      const text = switches.urls && flipped.includes('url(') ? flipUrls(flipped) : flipped
      if (!isRuled && text === value) return undefined
      return [
        [property, value, LTR],
        [name, text, RTL],
      ]
    },
  }
}
