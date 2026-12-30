import { readState, type StateName } from '@umber-style/core'
import {
  isMarkedValue,
  orderBreakpoints,
  readCondition,
  type Condition,
} from '@umber-style/core/internal'
import {
  matchesCondition,
  readAttributeKey,
  type InteractionState,
  type NativeCondition,
} from '../state'
import {
  isMediaKey,
  readMediaQuery,
  type WindowState,
  warnAboutDroppedKey,
  warnAboutMarked,
  warnAboutValues,
} from '../window'
import {
  type NativeStyleObject,
  assignInOrder,
  convertValues,
  DEFAULT_REM_BASE,
  dropCoveredKeys,
  markEms,
} from '../native'
import type { Motion } from '../types'
import { readHandler } from './nativePlugins'
import { TEXT_KEYS } from './textScope'

/** What turning a style into a native style needs besides the style. */
export interface NativeSettings {
  /** The font size that `1rem` is; a `rem` or `em` length in a media query is this too. */
  readonly remBase: number
  /** The component or sheet entry the style belongs to, for the development warnings; undefined when it is not known. */
  readonly name?: string
  /** What runs the animation and transition keys, given with the `animated` option; without it they are dropped. */
  readonly motion?: Motion
  /**
   * Whether no plugin reads a marked value of the style: then each that its own handler does not resolve
   * (`dir()` and `keep()` have one) is removed, and reported with `console.error` in development. With a
   * plugin that has `native` they are all kept for it.
   */
  readonly resolvesMarked?: boolean
}

/** What a style depends on besides itself, at any depth of its `native` part and of its condition, state and media parts. */
export interface StyleKeys {
  /** Whether it has a `when()` or `whenScheme()` key: then it depends on the providers above. */
  isConditional: boolean
  /** Whether it has a `whenScheme()` key, which the system color scheme decides when no provider does. */
  hasScheme: boolean
  /** Its media query keys, each once, in the order they are met. */
  queries: string[]
  /** The states its `state()` keys name, each once, in the order they are met: then it depends on what the component is doing. */
  states: StateName[]
  /** The data attributes its `&[data-on]` keys test, each once, in the order they are met: then it depends on the props of those names. */
  attributes: string[]
}

/** The keys of a style that depends on nothing, which the styles with no key share. */
export const NO_KEYS: StyleKeys = {
  isConditional: false,
  hasScheme: false,
  queries: [],
  states: [],
  attributes: [],
}

/** What a key of a part stands for: a media query, a state, or a condition of the providers. */
export type PartKey =
  | { readonly kind: 'media' }
  | { readonly kind: 'state'; readonly name: StateName }
  | { readonly kind: 'attribute'; readonly name: string }
  | Condition

const MEDIA_PART: PartKey = { kind: 'media' }

const DEFAULT_SETTINGS: NativeSettings = { remBase: DEFAULT_REM_BASE }

/** Whether `value` is a plain object: the `native` part of a style. */
function isNested(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Whether the key `name` exists only on the web: a selector, an at-rule, a custom property, `label`, or
 * an `animation*` or `transition*` property (without the animated entry), or a timeline key
 * (`viewTimelineName`, `scrollTimelineName`, `timelineScope`, `timelineTrigger`), which React Native does not run
 * (`on('enter')` and the scroll and view timelines are run by `@umber-style/motion/react-native`).
 */
function isWebOnlyKey(name: string): boolean {
  return (
    name === 'label' ||
    name.includes('&') ||
    /^(?::|@|--|animation|transition|viewTimeline|scrollTimeline|timeline)/.test(name)
  )
}

/** Whether `key` is an animation or transition property, or one of their shorthands. */
export function isMotionKey(key: string): boolean {
  return key.startsWith('animation') || key.startsWith('transition')
}

/**
 * Whether `style` has an animation or transition key, at any depth of its `native` part and of its
 * condition, state and media parts (its `web` part is not read): the component it belongs to animates.
 */
export function hasMotion(style: Record<string, unknown>): boolean {
  for (const key in style) {
    if (isMotionKey(key)) return true
    const value = style[key]
    if (!isNested(value)) continue
    const isPart = key === 'native' || readPartKey(key) !== undefined
    if (isPart && hasMotion(value)) return true
  }
  return false
}

/**
 * Whether `style` names a text key (`color`, `fontSize`, ...), at any depth of its `native` part and of
 * its condition, state and media parts (its `web` part is not read): the component it belongs to provides the text scope.
 */
export function hasTextKey(style: Record<string, unknown>): boolean {
  for (const key in style) {
    if ((TEXT_KEYS as readonly string[]).includes(key)) return true
    const value = style[key]
    if (!isNested(value)) continue
    const isPart = key === 'native' || readPartKey(key) !== undefined
    if (isPart && hasTextKey(value)) return true
  }
  return false
}

/**
 * The condition and media keys of `style`, added to `into` (see `StyleKeys`); undefined when there are
 * none and no `into`, so that a style without them costs no object.
 */
export function collectKeys(
  style: Record<string, unknown>,
  into?: StyleKeys
): StyleKeys | undefined {
  let found = into
  for (const key in style) {
    const value = style[key]
    if (!isNested(value)) continue
    if (key === 'native') {
      found = collectKeys(value, found)
      continue
    }
    const part = readPartKey(key)
    if (part === undefined) continue
    found ??= { isConditional: false, hasScheme: false, queries: [], states: [], attributes: [] }
    addKey(found, key, part)
    found = collectKeys(value, found)
  }
  return found
}

/** What the key `key` of a part stands for, or undefined when it is not a media, state or condition key. */
export function readPartKey(key: string): PartKey | undefined {
  if (isMediaKey(key)) return MEDIA_PART
  const name = readState(key)
  if (name !== undefined) return { kind: 'state', name }
  const attribute = readAttributeKey(key)
  return attribute === undefined ? readCondition(key) : { kind: 'attribute', name: attribute }
}

/** Adds the key `key` of a part to `found`: a media query, a state or an attribute once, else that there is a condition, and whether it is a scheme. */
function addKey(found: StyleKeys, key: string, part: PartKey): void {
  if (part.kind === 'media') {
    if (!found.queries.includes(key)) found.queries.push(key)
  } else if (part.kind === 'state') {
    if (!found.states.includes(part.name)) found.states.push(part.name)
  } else if (part.kind === 'attribute') {
    if (!found.attributes.includes(part.name)) found.attributes.push(part.name)
  } else {
    found.isConditional = true
    found.hasScheme ||= part.kind === 'scheme'
  }
}

/** Whether the key `key` of a part is a media query that holds for `state`; with no `state` none does. */
export function matchesMedia(
  key: string,
  state: WindowState | undefined,
  remBase: number
): boolean {
  return state !== undefined && isMediaKey(key) && readMediaQuery(key).matches(state, remBase)
}

/** `style` without its marked values at its top level that no plugin reads and no handler resolves: each is reported in development. */
function removeMarked(style: Record<string, unknown>, name: string | undefined): void {
  for (const key of Object.keys(style)) {
    const value = style[key]
    if (!isMarkedValue(value) || readHandler(value) !== undefined) continue
    warnAboutMarked(key, value.mark, name)
    delete style[key]
  }
}

/**
 * Takes each `'none'` out of a list of animation names, with its item of every other `animation*` list,
 * a list shorter than the names repeated first, as CSS repeats it: the library runs no animation of a
 * list that holds a `'none'`.
 */
function leaveOutUnnamed(style: Record<string, unknown>): void {
  const { animationName } = style
  if (!Array.isArray(animationName) || !animationName.includes('none')) return
  const places = [...animationName.keys()].filter((index) => animationName[index] !== 'none')
  for (const [key, value] of Object.entries(style)) {
    if (!key.startsWith('animation') || !Array.isArray(value)) continue
    const kept = places.map((index) => value[index % value.length])
    style[key] = kept.length === 1 ? kept[0] : kept
  }
}

/**
 * `style` without the web-only keys: `label`, selectors (a key with `&` or one that starts with `:`),
 * at-rules, custom properties, and the `animation*` and `transition*` properties, each dropped whole; with
 * `settings.motion` (the `animated` option) those properties are kept and translated by it, one level at a
 * time, before the parts of that level are merged over them. Objects and arrays under any other key are kept
 * (`shadowOffset`, `transform`). A style written for both platforms has a `native` part, which is merged
 * over the rest, and a `web` part, which is dropped. A `when()` or `whenScheme()` key is a part that
 * applies when it matches `condition` (the nearest provider), a media query key one that applies when
 * it holds for `state` (the window), and a `state()` key one that applies when its state is `true` in
 * `interaction` (what the component is doing): the parts that apply are merged over the plain keys, in
 * the order they are written, as the web writes them after the base rule; with no `condition`, `state`
 * or `interaction` they are dropped. With `settings.resolvesMarked` a marked value that its own handler does not resolve is left out, with a development error. A string that is a length or a number becomes a number (`convertValues`);
 * one in `em` stays text, and the style is marked (`markEms`) for whoever knows the font size. In development a dropped key that is a mistake, and a value that is not converted, are warned about.
 */
export function toNativeStyle(
  style: Record<string, unknown>,
  condition?: NativeCondition,
  settings: NativeSettings = DEFAULT_SETTINGS,
  state?: WindowState,
  interaction?: InteractionState
): NativeStyleObject {
  const resolved = resolveParts(style, condition, settings, state, interaction)
  // Only now: a part may give the names and another their longhands, which CSS lines up by place.
  leaveOutUnnamed(resolved)
  return resolved as NativeStyleObject
}

/**
 * A copy of `style` without its `web` part and with its `native` part merged over the rest. A key written
 * after a shorthand that covers it stays; one written before is dropped, as on the web.
 */
export function mergeNativePart(style: Record<string, unknown>): Record<string, unknown> {
  const { web: _web, native, ...rest } = style
  return dropCoveredKeys(isNested(native) ? assignInOrder(rest, native) : rest)
}

/** `toNativeStyle` of one level and of the parts that apply to it, the animation names at their places. */
function resolveParts(
  style: Record<string, unknown>,
  condition: NativeCondition | undefined,
  settings: NativeSettings,
  state: WindowState | undefined,
  interaction: InteractionState | undefined
): Record<string, unknown> {
  const { name, remBase, motion } = settings
  const merged = mergeNativePart(style)
  const resolved = Object.fromEntries(
    Object.entries(merged).filter(([key]) => {
      if (!isWebOnlyKey(key) || (motion !== undefined && isMotionKey(key))) return true
      warnAboutDroppedKey(key, name)
      return false
    })
  )
  // The keys of this level are translated before the parts are merged over them, as the web reads each
  // rule apart: a shorthand here is expanded, and a value that is not valid is dropped, at this level.
  motion?.translate(resolved, name)
  // The width blocks are merged in the order the web writes them (`orderBreakpoints`), so the widest
  // block that matches wins here too, whatever order the styles named them in.
  const matching = orderBreakpoints(Object.keys(merged)).filter(
    (key) =>
      isNested(merged[key]) &&
      (matchesCondition(key, condition, interaction) || matchesMedia(key, state, remBase))
  )
  for (const key of matching)
    assignInOrder(
      resolved,
      resolveParts(merged[key] as Record<string, unknown>, condition, settings, state, interaction)
    )
  if (settings.resolvesMarked) removeMarked(resolved, name)
  // `'inherit'` is the web's word for taking the value from above; here the text scope does that, so the key goes.
  for (const key of TEXT_KEYS) if (resolved[key] === 'inherit') delete resolved[key]
  convertValues(resolved, remBase)
  // A length in `em` stays text here: the size it is read against is known where the element's styles are put together.
  markEms(resolved)
  warnAboutValues(resolved, name)
  return resolved
}
