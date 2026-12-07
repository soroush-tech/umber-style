import type { StyleValue } from './styleValue'

/** The axis a driver reads: `x` is left to right, `y` is top to bottom. */
export type DriverAxis = 'x' | 'y'

/** The query of a visitor who asked for less motion. */
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'

/** Whether there is a window: false on a server, where a driver has nothing to listen to. */
export function hasWindow(): boolean {
  return typeof window !== 'undefined'
}

/** Whether the visitor asked for less motion. False where the window cannot answer (it has no `matchMedia`). */
export function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_QUERY).matches
}

/** Makes `destroy()` of `value` run `cleanup` first, then what it did before, and returns `value`. */
export function withDestroy<V extends StyleValue>(value: V, cleanup: () => void): V {
  const destroyValue = value.destroy
  value.destroy = () => {
    cleanup()
    destroyValue()
  }
  return value
}
