import type { ElementType } from 'react'
import type { StateName } from '@umber-style/core'
import { platformPressable } from '../native'
import { type HeldMemory, type HeldName } from '../state'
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

/**
 * Whether a render gives its element a function `style` for the press alone. A `Pressable` keeps a press of
 * its own, which only a function `style` updates: once its `style` prop named `pressed`
 * (`isPressNamed`) it keeps getting one (`memory.isPressFollowed`), so that no press stays as it was.
 */
export function keepsOwnPress(
  memory: HeldMemory,
  component: ElementType,
  isMoving: boolean,
  isPressNamed: boolean
): boolean {
  if (isMoving || component !== platformPressable) return false
  memory.isPressFollowed ||= isPressNamed
  return memory.isPressFollowed
}

/** What `listOwnHeld` reads of a render. */
export interface PressRender {
  memory: HeldMemory
  /** Whether the render was given a layout transition. */
  isTransitioning: boolean
  component: ElementType
  /** The states the styles of the render name. */
  used: readonly StateName[]
  /** The `style` prop. */
  style: unknown
}

/**
 * The states a render keeps from events beside those its `style` names: `own`, and `pressed` for a
 * `Pressable` kept animated by a prop (`memory.isKeptAnimated`) in a render with no layout transition, whose
 * styles name `pressed` or whose `style` is a function. The animated component calls no function `style`,
 * so the press is kept as state instead.
 */
export function listOwnHeld(own: readonly HeldName[], render: PressRender): readonly HeldName[] {
  const { memory, isTransitioning, component, used, style } = render
  const keepsPress =
    !!memory.isKeptAnimated &&
    !isTransitioning &&
    component === platformPressable &&
    (used.includes('pressed') || typeof style === 'function')
  return keepsPress ? [...own, 'pressed'] : own
}
