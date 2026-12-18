import type { SharedRem } from './sharedStyle'

/**
 * `value` as a length in `rem`: `rem(1.5)` is `'1.5rem'`. It is the helper of the web; the React Native
 * binding has one of the same name that gives the number of pixels.
 */
export function rem(value: number): SharedRem {
  if (typeof value !== 'number') {
    throw new TypeError(`rem(): a value must be a number, got ${typeof value}`)
  }
  if (!Number.isFinite(value)) throw new RangeError(`rem(): a value must be finite, got ${value}`)
  return `${value}rem`
}
