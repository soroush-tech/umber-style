import type { CachePlugin } from '@umber-style/core'
import { LTR, RTL, SUPPORTS_DIR, toSides } from './dir'
import { flipBackgroundPosition } from './background'
import { flipCursor } from './cursor'
import { flipEdge } from './edges'
import { flipFourValues } from './fourValues'
import { swapKeywords } from './keywords'
import { flipRadius } from './radius'
import { flipShadow } from './shadows'
import { flipTranslate, flipTranslateProperty } from './translate'
import { flipUrls } from './urls'

export type { CachePlugin, SharedStyleValue } from '@umber-style/core'
import { transformNativeStyle, type NativeContext } from './nativeFlips'
import { createName, readSwitches, type RtlOptions } from './switches'

export { dir, type DirValues } from './dir'
export { keep } from './keep'
export type { RtlOptions } from './switches'

/** A selector that already names a direction: `[dir="rtl"] .c`, `.c:dir(rtl)`. */
const NAMES_DIRECTION = /\[dir|:dir\(/

/** Whether this is a production build: `process.env.NODE_ENV` is `production`. Where `process` does not exist it is taken as one. */
function isProduction(): boolean {
  try {
    return process.env.NODE_ENV === 'production'
  } catch {
    return true
  }
}

/**
 * In development, warns once for each selector that names a direction, when a declaration under it is changed
 * by `rtl()`: its rule is flipped too. The selector of the compile that only names a class (`&`) is not the rule's, so it is not warned
 * about; nothing is warned about in production.
 */
function warnAboutDirection(selector: string, warned: Set<string>): void {
  if (
    isProduction() ||
    selector.includes('&') ||
    !NAMES_DIRECTION.test(selector) ||
    warned.has(selector)
  ) {
    return
  }
  warned.add(selector)
  console.warn(
    `[rtl] The rule "${selector}" names a direction, and with rtl() it is flipped too, so its value is flipped twice. Use dir({ ltr, rtl }) for a value per direction instead.`
  )
}

/**
 * The plugin `rtl()` returns: a `CachePlugin` for the web, which also has `native`, the member that the
 * React Native binding runs over its styles. One object serves every platform.
 */
export interface RtlPlugin extends CachePlugin {
  /**
   * The native style `style` for the direction of `context`: under `rtl`, a key that names a side is the start
   * or the end that is on the other one (`marginLeft` is `marginStart`), and what else the platform does not mirror
   * (the `translateX` of `transform`, `boxShadow`, `shadowOffset.width`, `textShadowOffset.width`, the `textAlign` of a
   * `TextInput`) is flipped; a `dir()` value is its side of the direction. The same object when nothing changes.
   */
  native<S extends object>(style: S, context: NativeContext): S
  /**
   * The same for the `style` prop of a component: only the keys that name a side are mirrored, and no value is flipped, so a style that went through the plugin before stays as it is.
   */
  nativeSides<S extends object>(style: S, context: NativeContext): S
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
  ['scroll-margin-left', ['margin', renameEdge]],
  ['scroll-margin-right', ['margin', renameEdge]],
  ['scroll-margin', ['margin', fourValues]],
  ['scroll-padding-left', ['padding', renameEdge]],
  ['scroll-padding-right', ['padding', renameEdge]],
  ['scroll-padding', ['padding', fourValues]],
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

/**
 * The plugin of the default style (`configure({ plugins: [rtl()] })`) that writes both directions of a
 * style in one class: a declaration that differs for the other side is written as it is under `:where(:dir(ltr))`
 * and flipped under `:where(:dir(rtl))` (`margin-left` is `margin-right`, never a logical property), a value
 * that names or measures a side for the other one; one that is the same both ways (`margin: 0`) stays in the
 * class itself; `@supports not selector(:dir(ltr))` gives
 * the left-to-right declarations to a browser without `:dir()`. A `dir()` value is written as it is given,
 * each side under its own condition. In development a rule whose selector names a direction (`[dir` or
 * `:dir(`) is warned about once: it is flipped like any other. Logical properties, the values `start` and `end`, vertical values and
 * unknown properties are left as they are. `options` turns kinds off (or `urls` on).
 */
export function rtl(options: RtlOptions = {}): RtlPlugin {
  const warned = new Set<string>()
  const switches = readSwitches(options)
  return {
    name: createName('rtl', switches),
    native: (style, { dir, isAlignMirrored }) =>
      transformNativeStyle(style, dir, switches, isAlignMirrored),
    nativeSides: (style, { dir, isAlignMirrored }) =>
      transformNativeStyle(style, dir, switches, isAlignMirrored, true),
    conditions: [LTR, RTL],
    fallback: `@supports not selector(${SUPPORTS_DIR})`,
    declaration(property, value, selector) {
      if (typeof value !== 'string')
        return value.mark === 'dir' ? toSides(property, value) : undefined
      const rule = RULES.get(property)
      const isRuled = rule !== undefined && switches[rule[0]]
      const [name, flipped] = isRuled ? rule[1](property, value) : [property, value]
      const text = switches.urls && flipped.includes('url(') ? flipUrls(flipped) : flipped
      // Only a declaration that the plugin changes is written for each direction, and flipped.
      const isChanged = name !== property || text !== value
      // The same both ways: the declaration stays in the class itself, in its place.
      if (!isChanged) return undefined
      warnAboutDirection(selector, warned)
      return [
        [property, value, LTR],
        [name, text, RTL],
      ]
    },
  }
}
