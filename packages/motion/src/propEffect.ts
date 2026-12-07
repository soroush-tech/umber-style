import { createEffect, type EffectInput } from './createEffect'

const writeProperties = createEffect<object>((target, key, value) => {
  ;(target as Record<string, unknown>)[key] = value
})

/**
 * Writes properties of `target` (a text node's `textContent`, a canvas object, any object) from values,
 * in the `render` step, at most once per frame. A value is a `StyleValue` (written again after each
 * change) or a number or text (written once). It refuses, with a `TypeError` before it writes anything,
 * `style` (a style is a class, not a property) and `__proto__`. Returns what stops it.
 */
export function propEffect<Target extends object>(
  target: Target,
  inputs: { readonly [Key in keyof Target & string]?: EffectInput }
): () => void {
  for (const key of Object.keys(inputs)) {
    if (key === 'style' || key === '__proto__') {
      throw new TypeError(`propEffect(): "${key}" is refused: an effect does not write it.`)
    }
  }
  return writeProperties(target, inputs as Readonly<Record<string, EffectInput>>)
}
