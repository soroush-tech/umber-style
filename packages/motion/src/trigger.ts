import {
  at,
  markValue,
  state,
  type StateKey,
  type WebNested,
  type WebProperties,
} from '@umber-style/core'
import type { AnimationStyle } from './animation'
import { IN_VIEW_ATTRIBUTE, REPEAT_PROPERTY, enterTrigger } from './inView'
import { keepEntry, kebab } from './keep'
import { NO_TRANSITION, REDUCED_MOTION, REDUCED_TRANSITION, type ReduceMotion } from './reduce'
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

/** What `keep` takes for one item of its list. */
export type KeepItem =
  | string
  | TransitionStyle
  | StateOnStyle
  | ToggleOnStyle
  | KeptOnStyle
  | KeptToggleOnStyle

/** What a transition trigger takes to keep the transitions its element has (joined on the web only). */
export interface KeepOptions extends OnOptions {
  /**
   * `true` keeps every transition of the `transition` shorthand that the engine holds for the element.
   * A list keeps what it names: a property, a full transition as text, or what `transition()`,
   * `transitions()` or `on()` of a state returned.
   */
  keep: true | readonly KeepItem[]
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
  [REDUCED_TRANSITION]?: typeof NO_TRANSITION
}

/** The style of `on('hover' | 'focus' | 'active')`: the transition and the state block with the end values. */
export type StateOnStyle = TransitionStyle & Record<StateKey, WebNested> & ReducedTransition

/** The style of `on('toggle')`: the transition and the `[data-on]` block with the end values. */
export type ToggleOnStyle = TransitionStyle & Record<'&[data-on]', WebNested> & ReducedTransition

declare const KEPT: unique symbol

/** What marks the type of a result with `keep`: it has no `transition`, the engine writes it. */
type Kept = { readonly [KEPT]?: true }

/** The style of `on('hover' | 'focus' | 'active')` with `keep`: the state block with the end values. */
export type KeptOnStyle = Record<StateKey, WebNested> & Kept

/** The style of `on('toggle')` with `keep`: the `[data-on]` block with the end values. */
export type KeptToggleOnStyle = Record<'&[data-on]', WebNested> & Kept

/**
 * The style of `on('enter')`: the animation's own keys, the keys of the native trigger of the web, a `native`
 * part for React Native and a fallback block for a browser without the trigger. The keys that are not an
 * animation's are typed loosely: they are written for a platform, not read by an author.
 */
export type EnterOnStyle = AnimationStyle & {
  timelineTrigger: string
  animationTrigger: string
  native: WebNested
}

/** The attribute `toggle()` sets. */
export const TOGGLE_ATTRIBUTE = 'data-on'

const TRIGGERS: ReadonlySet<string> = new Set(['hover', 'focus', 'active', 'toggle', 'enter'])

const STATE_OF: Readonly<Record<StateTrigger, 'hovered' | 'focused' | 'pressed'>> = {
  hover: 'hovered',
  focus: 'focused',
  active: 'pressed',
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
  return (options.reduce ?? 'end') === 'end' ? { [REDUCED_TRANSITION]: NO_TRANSITION } : {}
}

/**
 * `style` as a `native` part that the web writes nothing for, also in a nested block, where a plain
 * `native` object would be compiled as a selector. It is a marked value, which the serializer reads as no
 * nested style and, with no plugin for it, writes nothing for. Its own members are hidden, since React
 * Native merges every enumerable key of the part.
 */
function nativeOnly(style: TransitionStyle & ReducedTransition): object {
  const part = markValue('motion-native', {})
  Object.defineProperties(part, { mark: { enumerable: false }, values: { enumerable: false } })
  return Object.assign(part, style)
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

/** Where script is off, so that the observer of the fallback never comes. */
const SCRIPT_OFF = '@media (scripting: none)'

/** The name of the trigger of an effect: its animation name, with what a custom identifier cannot hold replaced. */
function triggerName(effect: AnimationStyle): string {
  return `--${effect.animationName.replace(/[^\w-]/g, '-')}-enter`
}

/**
 * What React Native runs of `on('enter')`, in the `native` part (dropped on the web): the binding follows the
 * `&[data-umber-in-view]` block as a state that the `data-umber-in-view` prop tells (`useInView` of
 * `@umber-style/motion/react-native` gives it). Once: the animation is held at its first keyframe, paused,
 * until the element is in view. Repeating: there is no animation until the element is in view, so each entry
 * starts it again.
 */
function enterNative(effect: AnimationStyle, repeat: boolean): WebNested {
  const inView = `&[${IN_VIEW_ATTRIBUTE}]`
  if (repeat) return { animationName: 'none', [inView]: { animationName: effect.animationName } }
  return {
    animationPlayState: 'paused',
    animationFillMode: heldFill(effect.animationFillMode),
    [inView]: { animationPlayState: 'running' },
  }
}

function enter(effect: AnimationStyle, { repeat = false }: EnterOptions): EnterOnStyle {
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
      // Nothing would set the attribute: the animation plays on load, and the content is not left hidden.
      [SCRIPT_OFF]: { animationPlayState: 'running' },
    },
    native: enterNative(effect, repeat),
    ...(reduced !== undefined && { [REDUCED_MOTION]: reduced }),
  } as EnterOnStyle
}

/**
 * The style that runs a motion when something happens to the element.
 *
 * - `on('hover' | 'focus' | 'active', values, options)`: `values` are the end values (the element's own
 *   style is the start), reached with a transition. Written under the state keys of the engine, which on
 *   the web are `&:hover`, `&:focus-visible` and `&:active`, and which React Native follows.
 * - `on('toggle', values, options)`: the same, under `&[data-on]` (web only); `toggle()` sets it.
 * - `keep` in the options of a state trigger: the transitions the element already has stay, joined with
 *   the new ones where the style meets the element's. React Native does not join: it runs the
 *   transition of `on()` without `keep`. See `keep.md`.
 * - `on('enter', effect, { repeat })`: `effect` is what `animation()` returned; it starts when the
 *   element scrolls into view. See `inView.md`.
 *
 * Any other `trigger` is a `TypeError`, in every build.
 */
export function on(trigger: StateTrigger, values: OnValues, options: KeepOptions): KeptOnStyle
export function on(trigger: 'toggle', values: OnValues, options: KeepOptions): KeptToggleOnStyle
export function on(trigger: StateTrigger, values: OnValues, options: OnOptions): StateOnStyle
export function on(trigger: 'toggle', values: OnValues, options: OnOptions): ToggleOnStyle
export function on(trigger: 'enter', effect: AnimationStyle, options?: EnterOptions): EnterOnStyle
export function on(
  trigger: StateTrigger | 'toggle' | 'enter',
  values: OnValues | AnimationStyle,
  options: OnOptions | EnterOptions = {}
): StateOnStyle | ToggleOnStyle | EnterOnStyle | KeptOnStyle | KeptToggleOnStyle {
  if (!TRIGGERS.has(trigger)) {
    throw new TypeError(
      `on(): "${trigger}" is not a trigger. Use 'hover', 'focus', 'active', 'toggle' or 'enter'; the pressed state is 'active'.`
    )
  }
  const { keep } = options as Partial<KeepOptions>
  if (trigger === 'enter') {
    if (keep !== undefined) {
      throw new TypeError("on('enter') takes no `keep`: it runs an animation, not a transition.")
    }
    return enter(values as AnimationStyle, options as EnterOptions)
  }
  const end = values as OnValues
  const given = options as OnOptions
  const block = trigger === 'toggle' ? at('&[data-on]', end) : at(state(STATE_OF[trigger]), end)
  if (keep !== undefined) {
    const written = transitionOf(end, given)
    const entry = keepEntry(trigger, written.transition, given.reduce ?? 'end', keep)
    // React Native composes nothing: it runs what `on()` writes without `keep`.
    const native = nativeOnly({ ...written, ...reducedOf(given) })
    return { ...entry, ...block, native } as KeptOnStyle
  }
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
