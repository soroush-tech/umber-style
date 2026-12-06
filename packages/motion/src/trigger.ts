import {
  at,
  state,
  type StateKey,
  type WebNested,
  type WebProperties,
  type WebStyleObject,
} from '@umber-style/core'
import type { AnimationStyle } from './animation'
import { IN_VIEW_ATTRIBUTE, REPEAT_PROPERTY, enterTrigger } from './inView'
import { NO_TRANSITION, REDUCED_MOTION, type ReduceMotion } from './reduce'
import type { MotionTime } from './time'
import { transition, transitions, type TransitionStyle } from './transition'

/** The triggers that move an element to the end values and back, with a transition. */
export type StateTrigger = 'hover' | 'focus' | 'active'

/** What a transition trigger takes. */
export interface OnOptions {
  /** A number of milliseconds, or a token or CSS time as text. */
  duration: MotionTime
  /** Default `ease`, the default of CSS. */
  easing?: string
  /** A number of milliseconds, or a token or CSS time as text. Default 0. */
  delay?: MotionTime
  /** `end` (the default) switches the transition off under `prefers-reduced-motion: reduce`, so the end values apply at once; `none` leaves it. */
  reduce?: ReduceMotion
}

/** What `on('enter')` takes. */
export interface EnterOptions {
  /** Play again each time the element comes into view, and back when it leaves. Default false: once. */
  repeat?: boolean
}

/**
 * The end values a transition trigger takes: CSS properties in camelCase, valued as a style takes
 * them, so they are a style in the default and in the strict style types.
 */
export type OnValues = Readonly<WebProperties & { [property: `--${string}`]: string | number }>

type ReducedTransition = {
  [REDUCED_MOTION]?: typeof NO_TRANSITION
}

/** The style of `on('hover' | 'focus' | 'active')`: the transition and the state block with the end values. */
export type StateOnStyle = TransitionStyle & Record<StateKey, WebNested> & ReducedTransition

/** The style of `on('toggle')`: the transition and the `[data-on]` block with the end values. */
export type ToggleOnStyle = TransitionStyle & Record<'&[data-on]', WebNested> & ReducedTransition

/** The attribute `toggle()` sets. */
export const TOGGLE_ATTRIBUTE = 'data-on'

const STATE_OF: Readonly<Record<StateTrigger, 'hovered' | 'focused' | 'pressed'>> = {
  hover: 'hovered',
  focus: 'focused',
  active: 'pressed',
}

/** The prefix a vendor property gets in CSS: `WebkitMask` is `-webkit-mask` and `msTransform` is `-ms-transform`. */
const VENDOR_MS = /^ms-/

/** `backgroundColor` as CSS writes it, `background-color`; custom properties are left as they are. */
function kebab(property: string): string {
  if (property.startsWith('--')) return property
  return property
    .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    .replace(VENDOR_MS, '-ms-')
}

function transitionOf(values: OnValues, options: OnOptions): TransitionStyle {
  const { duration, easing, delay } = options
  return transitions(
    Object.keys(values).map((property) =>
      transition({ property: kebab(property), duration, easing, delay })
    )
  )
}

function reducedOf(options: OnOptions): ReducedTransition {
  return (options.reduce ?? 'end') === 'end' ? { [REDUCED_MOTION]: NO_TRANSITION } : {}
}

/** What the fill mode must be for an animation held before it starts to show its first keyframe. */
const HELD_FILL: Readonly<Record<string, string>> = {
  none: 'backwards',
  forwards: 'both',
}

/** The fill of each animation of the list, made one that applies before the start. */
function heldFill(fill: string): string {
  return fill
    .split(',')
    .map((part) => HELD_FILL[part.trim()] ?? part.trim())
    .join(', ')
}

/** What a browser must understand for the native trigger; the fallback is written for one that does not. */
const NATIVE_TRIGGER = '@supports not (timeline-trigger: --x view())'

/** The name of the trigger of an effect: its animation name, with what a custom identifier cannot hold replaced. */
function triggerName(effect: AnimationStyle): string {
  return `--${effect.animationName.replace(/[^\w-]/g, '-')}-enter`
}

function enter(effect: AnimationStyle, { repeat = false }: EnterOptions): WebStyleObject {
  const { [REDUCED_MOTION]: reduced, ...main } = effect
  const name = triggerName(effect)
  const actions = repeat ? 'play-forwards play-backwards' : 'play-once'
  return {
    ...main,
    timelineTrigger: `${name} view() entry 0% exit 100%`,
    animationTrigger: enterTrigger(`${name} ${actions}`),
    // Only where the native trigger is missing: with both, a full-page capture would play everything at once.
    [NATIVE_TRIGGER]: {
      animationPlayState: 'paused',
      animationFillMode: heldFill(main.animationFillMode),
      [`&[${IN_VIEW_ATTRIBUTE}]`]: {
        animationPlayState: 'running',
        ...(repeat && { [REPEAT_PROPERTY]: 'repeat' }),
      },
    },
    ...(reduced !== undefined && { [REDUCED_MOTION]: reduced }),
  } as WebStyleObject
}

/**
 * The style that runs a motion when something happens to the element.
 *
 * - `on('hover' | 'focus' | 'active', values, options)`: `values` are the end values (the element's own
 *   style is the start), reached with a transition. Written under the state keys of the engine, which on
 *   the web are `&:hover`, `&:focus-visible` and `&:active`, and which React Native follows.
 * - `on('toggle', values, options)`: the same, under `&[data-on]` (web only); `toggle()` sets it.
 * - `on('enter', effect, { repeat })`: `effect` is what `animation()` returned; it starts when the
 *   element scrolls into view. See `inView.md`.
 */
export function on(trigger: StateTrigger, values: OnValues, options: OnOptions): StateOnStyle
export function on(trigger: 'toggle', values: OnValues, options: OnOptions): ToggleOnStyle
export function on(trigger: 'enter', effect: AnimationStyle, options?: EnterOptions): WebStyleObject
export function on(
  trigger: StateTrigger | 'toggle' | 'enter',
  values: OnValues | AnimationStyle,
  options: OnOptions | EnterOptions = {}
): StateOnStyle | ToggleOnStyle | WebStyleObject {
  if (trigger === 'enter') return enter(values as AnimationStyle, options as EnterOptions)
  const end = values as OnValues
  const given = options as OnOptions
  const block = trigger === 'toggle' ? at('&[data-on]', end) : at(state(STATE_OF[trigger]), end)
  return { ...transitionOf(end, given), ...block, ...reducedOf(given) } as
    | StateOnStyle
    | ToggleOnStyle
}

/**
 * Sets or removes `data-on` on an element, which the block of `on('toggle')` reads. With no `isOn` it
 * flips it. Returns the new state.
 */
export function toggle(
  element: { toggleAttribute(name: string, force?: boolean): boolean },
  isOn?: boolean
): boolean {
  return element.toggleAttribute(TOGGLE_ATTRIBUTE, isOn)
}
