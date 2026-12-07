import { createEffect, type EffectInput } from './createEffect'

/** The attribute `key` names: `ariaValuenow` is `aria-valuenow`, `dataValue` is `data-value`. */
function toAttributeName(key: string): string {
  return key.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

/** Throws a `TypeError` for a key that is `style` or an event handler (`on` and anything after it, in any case). */
function assertWritable(key: string): void {
  const plain = key.replaceAll('-', '').toLowerCase()
  if (plain === 'style' || plain.startsWith('on')) {
    throw new TypeError(
      `attrEffect(): "${key}" is refused: an effect never writes a style attribute or an event handler.`
    )
  }
}

const writeAttributes = createEffect<Element>((element, key, value) => {
  element.setAttribute(toAttributeName(key), String(value))
})

/**
 * Writes attributes of `element` from values, in the `render` step, at most once per frame. A key is
 * the attribute in camel case (`ariaValuenow` writes `aria-valuenow`, `dataValue` writes `data-value`);
 * a value is a `StyleValue` (written again after each change) or a number or text (written once).
 * It refuses, with a `TypeError` before it writes anything, `style` and any `on` attribute: a style is
 * a class, not an attribute. Returns what stops it.
 */
export function attrEffect(
  element: Element,
  inputs: Readonly<Record<string, EffectInput>>
): () => void {
  for (const key of Object.keys(inputs)) assertWritable(key)
  return writeAttributes(element, inputs)
}
