import type { ElementType } from 'react'
import type { StateName } from '@umber-style/core'
import { readWindowState, type WindowState } from '../window'
import type { Motion } from '../types'
import { platformText } from '../native'
import { hasMotion, hasTextKey } from './toNativeStyle'

/** What a style function returns: a style, or nothing. */
export type StyleResult = Record<string, never> | null | undefined | false

/** A style that is a function of the props and the theme. */
export type StyleFunction = (props: Record<string, unknown>) => StyleResult

/** What `Pressable` gives a `style` that is a function. */
export interface PressState {
  pressed: boolean
}

/** A `style` prop that is a function, as `Pressable` takes one. */
export type OwnStyle = (press: PressState) => unknown

/**
 * What one style of a component is: a function, run on each render; an object that is fixed, registered
 * once; one that depends on the window only, registered once for each set of matching queries; or one
 * that depends on the providers or on what the component is doing, resolved on each render.
 */
export type Kind = 'function' | 'fixed' | 'window' | 'conditional'

/** The states, in the order of the part of the key of a resolved style that says which of them hold. */
export const STATE_ORDER: readonly StateName[] = ['hovered', 'pressed', 'focused', 'disabled']

/** The name a component is known by: its `displayName`, else the name of its function; undefined when it has neither. */
export function readComponentName(component: Exclude<ElementType, string>): string | undefined {
  const { displayName, name } = component as { displayName?: string; name?: string }
  return displayName || name || undefined
}

/** Whether the style `style` has an animation or transition key, where `motion` runs them. */
export function isMovingStyle(style: unknown, motion: Motion | undefined): boolean {
  return motion !== undefined && typeof style === 'object' && !!style && hasMotion(style as never)
}

/** `lists` joined, each item once, in order. */
export function joinItems<T>(lists: readonly (readonly T[])[]): T[] {
  return [...new Set(lists.flat())]
}

/**
 * Whether `base` reads the text scope: the platform's `Text`, or a component that renders a `Text` and says
 * so with the static property `readsTextScope: true`.
 */
export function readsText(base: Exclude<ElementType, string>): boolean {
  return base === platformText || (base as { readsTextScope?: unknown }).readsTextScope === true
}

/** Whether a component made of `styles` over a base that is (`isReader`) or is not a reader provides the text scope: a reader does, and so does one with a function style or a style that names a text key. */
export function providesText(isReader: boolean, styles: readonly unknown[]): boolean {
  return (
    isReader ||
    styles.some(
      (style) =>
        typeof style === 'function' || (!!style && hasTextKey(style as Record<string, unknown>))
    )
  )
}

/** The window now, when there are queries to evaluate. */
export function readStateFor(queries: readonly string[]): WindowState | undefined {
  return queries.length > 0 ? readWindowState() : undefined
}
