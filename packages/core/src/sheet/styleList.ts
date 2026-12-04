import { readSharedState } from '../state'
import type { StyleInput, StylerOptions } from '../types'

/** `text` in kebab-case: ButtonBase gives button-base. */
function toKebabCase(text: string): string {
  return text.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

/** The `{ label }` styles that `createStyler` puts before the styles of each component: a wrapper finds the labels of the components it wraps among their styles, also those of a component made by another copy of the core. */
export const labelStyles = readSharedState('core.label-styles@1', () => new WeakSet<object>())

/** The label of a styled component: `label` as it is, else `name-slot`, or '' with neither. */
export function createLabel({ name, slot = 'root', label }: StylerOptions): string {
  if (label) return label
  return name ? `${toKebabCase(name)}-${toKebabCase(slot)}` : ''
}

/**
 * The style list of a styled component, as `createStyler` keeps it and a component made over it reads it
 * (`_styles`): the styles of the component it wraps (`inherited`) without their `{ label }`, its own `{ label }`
 * when it has one (registered in `labelStyles`), then `styles`. The label of a class is the last one of the
 * chain: `styled(Base, { name: 'Flat' })` is `flat-root`, not `base-root-flat-root`, and an extension with no label
 * of its own has none. A stand-in that has no engine yet gives its `_styles` from
 * this, the same list the real component will have.
 */
export function createStyleList(
  stylerOptions: StylerOptions,
  styles: readonly StyleInput[],
  inherited: readonly StyleInput[] = []
): StyleInput[] {
  const label = createLabel(stylerOptions)
  const ownLabel = label ? [{ label }] : []
  for (const style of ownLabel) labelStyles.add(style)
  const kept = inherited.filter((style) => !labelStyles.has(style as object))
  return [...kept, ...ownLabel, ...styles]
}
