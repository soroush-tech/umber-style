import { type HeldMemory } from '../state'
import { warnAboutLateMotion } from '../window'

/**
 * Sets the form of one instance for one of its renders (`memory.isAnimated`): what its component was at
 * its first render (`isComponentAnimated`), and animated for good from the first render of its own whose
 * function styles animate (`isRunMoving`). A mounted instance that changes is warned about: its element is
 * mounted again.
 */
export function noteInstanceForm(
  memory: HeldMemory,
  isRunMoving: boolean,
  isComponentAnimated: boolean,
  name: string | undefined
): void {
  if (isRunMoving) {
    if (memory.isAnimated === false) warnAboutLateMotion(name)
    memory.isAnimated = true
  }
  memory.isAnimated ??= isComponentAnimated
}
