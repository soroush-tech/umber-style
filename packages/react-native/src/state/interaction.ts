import { useState } from 'react'
import type { StateName } from '@umber-style/core'
import type { InteractionState } from './conditions'

/**
 * The states that a component learns from its own events and keeps: hover and focus, and the press of a
 * component that animates (its `style` must stay a list the animation library reads, not a function).
 */
export type HeldName = Extract<StateName, 'hovered' | 'focused' | 'pressed'>

/** The hover and focus that a component keeps, and how its handlers change them. */
export interface HeldStates {
  /** The states that hold now. */
  readonly states: InteractionState
  /** Sets one state; nothing renders again when it is already so. */
  readonly set: (name: HeldName, value: boolean) => void
  /** What the component remembers of its earlier renders; written in a render, and never rendered for. */
  readonly memory: HeldMemory
}

/** What a component remembers beside its held states. */
export interface HeldMemory {
  /** Whether its `Pressable` was given a function `style` for a `pressed` that the `style` prop named. */
  isPressFollowed: boolean
  /** Whether this instance renders the animated form of its component for good; undefined before its first render. */
  isAnimated?: boolean
  /** Whether a prop it was given once (a layout transition, motion in `style`) keeps this instance in the animated form. */
  isKeptAnimated?: boolean
}

/** The props a component is told a state with, for a component that does not report it itself. */
const STATE_PROPS: ReadonlySet<string> = new Set(['pressed', 'hovered', 'focused'])

/** The handlers that tell each held state, on and off: the ones `Pressable` takes. */
const HELD_EVENTS: Readonly<Record<HeldName, readonly [string, string]>> = {
  hovered: ['onHoverIn', 'onHoverOut'],
  focused: ['onFocus', 'onBlur'],
  pressed: ['onPressIn', 'onPressOut'],
}

const NO_STATES: InteractionState = {}
const NO_ATTRIBUTES: readonly string[] = []

/** Whether `name` is one of the props that tell a state: `pressed`, `hovered`, `focused`. */
export function isStateProp(name: string): boolean {
  return STATE_PROPS.has(name)
}

/** Whether `name` is a state that every component that names it learns from its events and keeps: hover and focus. */
export function isHeldName(name: StateName): name is Exclude<HeldName, 'pressed'> {
  return name === 'hovered' || name === 'focused'
}

/**
 * What a component is doing, as its props and the states it keeps say: `disabled` from `disabled`,
 * `aria-disabled`, `accessibilityState.disabled` or `editable={false}` (a `TextInput`); `pressed`,
 * `hovered` and `focused` from the props of those names, or from `held`. `attributes` are the data
 * attributes the styles test (`&[data-on]`): each is on when the prop of its name is set.
 */
export function readInteraction(
  props: Record<string, unknown>,
  held?: InteractionState,
  attributes: readonly string[] = NO_ATTRIBUTES
): InteractionState {
  const accessibilityState = props.accessibilityState as { disabled?: unknown } | undefined
  return {
    disabled:
      props.disabled === true ||
      props['aria-disabled'] === true ||
      accessibilityState?.disabled === true ||
      props.editable === false,
    pressed: props.pressed === true || held?.pressed === true,
    hovered: props.hovered === true || held?.hovered === true,
    focused: props.focused === true || held?.focused === true,
    attributes: attributes.filter((name) => isOn(props[name])),
  }
}

/** Whether the prop of a data attribute is on: set to anything but `false`, `null` and `undefined`, as `data-on=""` is on the web. */
function isOn(value: unknown): boolean {
  return value !== undefined && value !== null && value !== false
}

/** The states a component keeps and what it remembers, as one state. */
function createSlot(): { states: InteractionState; memory: HeldMemory } {
  return { states: NO_STATES, memory: { isPressFollowed: false } }
}

/** The hover and focus of a component, kept as its state. */
export function useHeldStates(): HeldStates {
  const [{ states, memory }, setSlot] = useState(createSlot)
  const set = (name: HeldName, value: boolean) =>
    setSlot((current) =>
      current.states[name] === value
        ? current
        : { memory: current.memory, states: { ...current.states, [name]: value } }
    )
  return { states, set, memory }
}

/**
 * The states whose events a render listens for: `own` (those of the component's styles), those `inStyle`
 * (the `style` prop names them; the press only where the component moves, whose `style` cannot be a
 * function), and any that is still true, so that its end is heard. `own` itself when there are no others.
 */
export function listHeardStates(
  own: readonly HeldName[],
  inStyle: readonly StateName[],
  isMoving: boolean,
  held: InteractionState
): readonly HeldName[] {
  if (inStyle.length === 0 && held === NO_STATES) return own
  return (Object.keys(HELD_EVENTS) as HeldName[]).filter(
    (name) =>
      own.includes(name) ||
      held[name] === true ||
      (inStyle.includes(name) && (name !== 'pressed' || isMoving))
  )
}

/**
 * The handlers that keep `names` in `held` (`onHoverIn` and `onHoverOut`, `onFocus` and `onBlur`), each
 * of which then calls the handler of that name in `props`, when there is one, with the event.
 */
export function createHeldHandlers(
  names: readonly HeldName[],
  props: Record<string, unknown>,
  held: HeldStates
): Record<string, (event: unknown) => void> {
  const handlers: Record<string, (event: unknown) => void> = {}
  for (const name of names) {
    const [on, off] = HELD_EVENTS[name]
    handlers[on] = (event) => {
      held.set(name, true)
      callHandler(props[on], event)
    }
    handlers[off] = (event) => {
      held.set(name, false)
      callHandler(props[off], event)
    }
  }
  return handlers
}

/** Calls `handler` with `event` when it is a function. */
function callHandler(handler: unknown, event: unknown): void {
  if (typeof handler === 'function') handler(event)
}
