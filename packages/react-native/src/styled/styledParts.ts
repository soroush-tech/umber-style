import type { ElementType } from 'react'
import type { StateName } from '@umber-style/core'
import { readWindowState, warnAboutUnheldState, type WindowState } from '../window'
import type { Motion } from '../types'
import { type NativeStyleObject, platformText } from '../native'
import {
  type HeldName,
  type HeldStates,
  type InteractionState,
  isHeldName,
  isStateProp,
} from '../state'
import type { TextScope } from './textScope'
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

/** What `createStateStyle` of `styled.ts` is given: the props, the states the styles name and test, how a press resolves the styles, and the parts of the render. */
export interface StateRender {
  props: Record<string, unknown>
  used: readonly StateName[]
  styleOf: (interaction: InteractionState) => NativeStyleObject[]
  /** The `style` prop for what the component is doing, where it is not a function. */
  propStyleOf: (interaction: InteractionState) => unknown
  held: HeldStates
  isMoving: boolean
  tested: readonly string[]
  component: ElementType
  parent: TextScope
}

/** What `renderPlain` of `styled.ts` is given: the element to render, its props, the entries of its style, the text scope above it, and whether it has children to give a scope. */
export interface PlainRender {
  component: ElementType
  isMoving: boolean
  forwarded: Record<string, unknown>
  entries: unknown[]
  parent: TextScope
  hasChildren: boolean
}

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

/** `base`, and `found` after it (each item once) when the functions of a render named some; `base` itself when none ran. */
export function addFound<T>(base: readonly T[], found: readonly T[] | undefined): readonly T[] {
  return found === undefined ? base : joinItems([base, found])
}

/** `list` flattened at every depth, without the entries that are nothing (`undefined`, `false`, `null`, `0`, `''`). */
export function toEntries(list: readonly unknown[]): unknown[] {
  return list.flat(Infinity).filter(Boolean)
}

/**
 * Whether the prop `name` reaches the element; with `hasStates` the props that tell a state, and the data
 * attributes the styles test (`tested`), are the binding's unless `shouldForward` asks for them; `as` is the
 * binding's only where it replaces the component (`replaces`).
 */
export function isForwarded(
  name: string,
  hasStates: boolean,
  tested: readonly string[],
  replaces: boolean,
  shouldForward: ((name: string) => boolean) | undefined
): boolean {
  if (hasStates && (isStateProp(name) || tested.includes(name))) {
    return shouldForward?.(name) === true
  }
  const isOwn = (name === 'as' && replaces) || name === 'theme' || name === 'style'
  return !isOwn && (!shouldForward || shouldForward(name))
}

/** The props of `props` that `isKept` lets through, by name. */
export function pickProps(
  props: Record<string, unknown>,
  isKept: (name: string) => boolean
): Record<string, unknown> {
  const picked: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(props)) {
    if (isKept(name)) picked[name] = value
  }
  return picked
}

/**
 * Gives the element `pointerEvents: 'box-none'` or `'box-only'` of its `style` list as its prop too,
 * unless it has the prop: the web build translates the two values in a registered style and in the prop
 * only, and writes any other style inline, where they are not CSS. The style keeps them, so that a
 * component that passes on only `style` still has them. A `style` that is a function is not read.
 */
export function givePointerEvents(forwarded: Record<string, unknown>): void {
  const { style, pointerEvents } = forwarded
  if (pointerEvents !== undefined || !Array.isArray(style)) return
  let value: unknown
  for (const entry of style) value = (entry as { pointerEvents?: unknown }).pointerEvents ?? value
  if (value === 'box-none' || value === 'box-only') forwarded.pointerEvents = value
}

/** The window now, when there are queries to evaluate. */
export function readStateFor(queries: readonly string[]): WindowState | undefined {
  return queries.length > 0 ? readWindowState() : undefined
}

/** Warns, in development, about each state of `used` that is kept from events but that the render does not listen for. */
export function warnAboutUnheldStates(
  used: readonly StateName[],
  heard: readonly HeldName[],
  component: string | undefined
): void {
  for (const name of used) {
    if (isHeldName(name) && !heard.includes(name)) warnAboutUnheldState(name, component)
  }
}
