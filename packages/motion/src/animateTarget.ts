import { animateElement } from './animateElement'
import {
  checkAnimateOptions,
  createFinishedControls,
  type AnimatableValue,
  type AnimateControls,
  type AnimateValueOptions,
} from './animateOptions'
import { animateValue } from './animateValue'
import { hasFrames } from './frame'
import { readStyleValueControl } from './styleValue'

/**
 * Animates one target: a value made by `styleValue` (or the derived values) on the frame loop, anything else
 * as an element through its own `animate`. A target with nothing to run on (no frames, no `element.animate`:
 * a server) does nothing and gives controls that are done. The options are checked first.
 */
export function animateTarget(
  target: unknown,
  to: unknown,
  options: AnimateValueOptions
): AnimateControls {
  checkAnimateOptions(options)
  // A weak map answers undefined for anything that is not an object, so no check comes first.
  const control = readStyleValueControl(target as object)
  if (control !== undefined) {
    return hasFrames()
      ? animateValue(target as AnimatableValue, control, to, options)
      : createFinishedControls()
  }
  const element = target as Partial<Element> | null | undefined
  if (typeof element?.animate !== 'function') return createFinishedControls()
  return animateElement(element as Element, to as Keyframe[], options)
}
