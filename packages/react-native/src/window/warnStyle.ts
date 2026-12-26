import { readState } from '@umber-style/core'
import { readCondition } from '@umber-style/core/internal'
import { takesEm } from '../native'
import { readAttributeKey } from '../state'
import { isMediaKey, readMediaQuery } from './mediaQuery'

/** A length or `auto`: one value of a CSS shorthand. */
const SHORTHAND_ITEM = String.raw`(?:-?(?:\d+(?:\.\d*)?|\.\d+)(?:%|[a-z]*)|auto)`
const SHORTHAND = new RegExp(String.raw`^\s*${SHORTHAND_ITEM}(?:\s+${SHORTHAND_ITEM}){1,3}\s*$`)
/** A number and a unit, once the white space around them is cut. */
const UNIT_VALUE = /^-?(?:\d+(?:\.\d*)?|\.\d+)([a-z]+)$/i
/** The CSS length units, other than a percentage, `em` and the viewport units, that React Native does not take. */
const CSS_UNITS = new Set(['px', 'rem', 'ex', 'ch', 'pt', 'pc', 'cm', 'mm', 'in', 'q'])
/** The viewport units: `vh`, `vw`, `vmin`, `vmax`, `vi`, `vb`, and their small, large and dynamic forms (`dvh`). */
const VIEWPORT_UNIT = /^[sld]?v(?:h|w|i|b|min|max)$/
const CALC = /calc\(/i
const CURRENT_COLOR = /currentcolor/i
const ANIMATION_KEY = /^(?:animation|transition)/
/** The keys that name a timeline or scope it, which React Native does not run. */
const TIMELINE_KEY = /^(?:viewTimeline|scrollTimeline|timelineScope)/

const warned = new Set<string>()

/** Whether this is a development build: `process` may not exist, and then nothing is warned. */
export function isDevelopment(): boolean {
  return typeof process !== 'undefined' && process.env.NODE_ENV !== 'production'
}

/** Warns `message` once, with the name of the component (or sheet entry) in front when it is known. */
function warnOnce(message: string, name: string | undefined): void {
  const text = name === undefined ? message : `${name}: ${message}`
  if (warned.has(text)) return
  warned.add(text)
  console.warn(`@umber-style/react-native: ${text}`)
}

/** What is wrong with the CSS unit `unit` of `key: value`, or undefined when it is not a CSS unit. */
function describeUnit(key: string, value: string, unit: string): string | undefined {
  // An em that is a length is read against a font size later, where the element is rendered.
  if (unit === 'em') {
    return takesEm(key)
      ? undefined
      : `"${key}: ${value}" is in em, which React Native reads only where it takes a length; it is passed as it is.`
  }
  if (VIEWPORT_UNIT.test(unit)) {
    return `"${key}: ${value}" is in a viewport unit, which has no equivalent in a React Native style; it is passed as it is. Write a percentage, or a number computed from the window size.`
  }
  if (CSS_UNITS.has(unit)) {
    return `"${key}: ${value}" has a CSS unit; React Native takes a number (density-independent pixels) or a percentage.`
  }
  return undefined
}

/** What is wrong with the string `value` of `key` on React Native, or undefined when nothing is. */
function describeProblem(key: string, value: string): string | undefined {
  if (SHORTHAND.test(value)) {
    return `"${key}: ${value}" is a shorthand with several values; React Native takes one value for each key. Set each side or axis on its own.`
  }
  if (CALC.test(value)) {
    return `"${key}: ${value}" is a calc() expression, which React Native does not compute; it is passed as it is. Use add, subtract, multiply and divide, which return numbers.`
  }
  if (CURRENT_COLOR.test(value)) {
    return `"${key}: ${value}" uses currentColor, which React Native does not have; it is passed as it is. Give the colour itself.`
  }
  const match = UNIT_VALUE.exec(value.trim())
  return match === null ? undefined : describeUnit(key, value, match[1].toLowerCase())
}

/**
 * In development, warns (once for each distinct message) about the values that the types cannot reject
 * and that were not converted: a shorthand string with several values, a number with a CSS unit (the
 * viewport units have no equivalent, nor has `em` where no length is taken), a `calc()` expression, and `currentColor`. `name` is the
 * component or sheet entry the style belongs to, when it is known.
 */
export function warnAboutValues(style: Record<string, unknown>, name?: string): void {
  if (!isDevelopment()) return
  for (const [key, value] of Object.entries(style)) {
    const message = typeof value === 'string' ? describeProblem(key, value) : undefined
    if (message !== undefined) warnOnce(message, name)
  }
}

/**
 * In development, reports with `console.error` (once for each message) a marked value (`dir()`) under `key`
 * that no plugin reads and no handler of its own resolves, so that it is left out of the style: the key and
 * the mark. `name` is the component or sheet entry, when it is known.
 */
export function warnAboutMarked(key: string, mark: string, name?: string): void {
  if (!isDevelopment()) return
  const message = `"${key}" is a "${mark}" value that no plugin reads, so it is left out of the style. No plugin in configure({ plugins }) reads it.`
  const text = name === undefined ? message : `${name}: ${message}`
  if (warned.has(text)) return
  warned.add(text)
  console.error(`@umber-style/react-native: ${text}`)
}

/** In development, warns (once) that `key: value` has no `fontSize` on its element or above it, so the base size stands for it. */
export function warnAboutEmBase(
  key: string,
  value: string,
  remBase: number,
  name: string | undefined
): void {
  if (!isDevelopment()) return
  const missing = key === 'fontSize' ? 'above it' : 'on its element or above it'
  warnOnce(
    `"${key}: ${value}" has no fontSize ${missing}, so it is read against the base size ${remBase} (remBase). Give the text a fontSize.`,
    name
  )
}

/** In development, warns (once) that a sheet entry (or `css()`) leaves out `key: value`, a length in `em`. */
export function warnAboutSheetEm(key: string, value: string, name: string | undefined): void {
  if (!isDevelopment()) return
  warnOnce(
    `"${key}: ${value}" is in em, which a style sheet does not take: its styles are made before any element, so there is no font size to read it against. The value is left out. Write it in a styled component, or write a number.`,
    name
  )
}

/** Why a key of a timeline or a trigger is dropped, and until when. */
const TIMELINES_WEB_ONLY =
  'named timelines run on the web only: React Native has scroll() and view() with useTimelineProgress of @umber-style/motion/react-native'

/** The at-rule `on('enter')` writes the web's fallback under, for a browser without the native trigger; React Native runs the trigger from the `native` part of the same style. */
const NATIVE_TRIGGER_FALLBACK = '@supports not (timeline-trigger'

/** Why the web-only key `key` is dropped, or undefined when dropping it is not a mistake (`label`, `timelineTrigger` and the fallback at-rule that `on('enter')` writes for the web, a condition, state or attribute key, a media query that is evaluated). */
function describeDropped(key: string): string | undefined {
  if (
    key === 'label' ||
    key === 'timelineTrigger' ||
    key.startsWith(NATIVE_TRIGGER_FALLBACK) ||
    readCondition(key) !== undefined ||
    readState(key) !== undefined ||
    readAttributeKey(key) !== undefined
  ) {
    return undefined
  }
  if (isMediaKey(key)) {
    const { problem } = readMediaQuery(key)
    return problem === undefined ? undefined : `React Native does not evaluate ${problem}`
  }
  if (TIMELINE_KEY.test(key)) return TIMELINES_WEB_ONLY
  if (key.startsWith('@')) return 'React Native has no at-rules'
  if (key.startsWith('--')) return 'React Native has no custom properties'
  return 'React Native has no selectors'
}

/** What the warning about an animation or transition key says when the animated entry is not on, and how to turn it on. */
const MOTION_OFF =
  "the animated entry is not on, so animations and transitions do not run. With react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated })."

/**
 * In development, warns (once for each distinct message) that the web-only key `key`, written outside
 * the `web` part of a style, is dropped: a selector, an at-rule, a custom property, or a media query with
 * something the binding does not evaluate; or that an `animation*` or `transition*` key is dropped because
 * the animated entry is not on, and how to turn it on. `label`, a `when()`,
 * `whenScheme()` or `state()` key that does not match, and a media query that does not match are not
 * mistakes.
 */
export function warnAboutDroppedKey(key: string, name: string | undefined): void {
  if (!isDevelopment()) return
  if (ANIMATION_KEY.test(key)) {
    warnOnce(`"${key}" is dropped: ${MOTION_OFF}`, name)
    return
  }
  const reason = describeDropped(key)
  if (reason === undefined) return
  warnOnce(
    `"${key}" is dropped: ${reason}. A key for the web only goes in the web part of a shared style.`,
    name
  )
}

/** In development, warns (once) that a component is given the `layout` of `useLayoutTransition` and the animated entry is not on. */
export function warnAboutLayoutTransition(): void {
  if (!isDevelopment()) return
  warnOnce(
    "the layout of useLayoutTransition() does not animate: the animated entry is not on, so a size changes at once. With react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated }).",
    undefined
  )
}

/** What the state `name` is learned from, when the component keeps it. */
const HELD_EVENTS = { hovered: 'onHoverIn and onHoverOut', focused: 'onFocus and onBlur' }

/**
 * In development, warns (once for each component and state) that a function style names `hovered` or
 * `focused` while no object style of the component does: the component was made without the state it
 * would keep, so the state follows the prop of that name alone.
 */
export function warnAboutUnheldState(
  name: 'hovered' | 'focused',
  component: string | undefined
): void {
  if (!isDevelopment()) return
  warnOnce(
    `state('${name}') is named in a function style only, so the component keeps no ${name} state and follows the ${name} prop alone. Name it in an object style of the component as well (an empty part is enough) for the binding to follow ${HELD_EVENTS[name]}.`,
    component
  )
}

/** In development, warns (once for each query) that `useMediaQuery(query)` is always false: the binding does not evaluate `problem` in it. */
export function warnAboutQuery(query: string, problem: string): void {
  if (!isDevelopment()) return
  warnOnce(
    `useMediaQuery("${query}") is false: React Native does not evaluate ${problem}.`,
    undefined
  )
}

/**
 * In development, warns (once for each distinct message) about an animation or transition value that the
 * animated entry cannot read or the animation library would reject, with the name of the component.
 */
export function warnAboutMotion(message: string, name: string | undefined): void {
  if (!isDevelopment()) return
  warnOnce(message, name)
}

/**
 * In development, warns (once for each component) that a function style starts an animation or a
 * transition in a component whose object styles name none: from then on the component is wrapped in the
 * animated component of the library, and an instance that was mounted without it mounts again once.
 */
export function warnAboutLateMotion(component: string | undefined): void {
  if (!isDevelopment()) return
  warnOnce(
    'a function style returns an animation or transition key, and no object style of the component names one: the component is wrapped in the animated component of the library from now on, and an instance that was already mounted mounts again once. Name an animation or transition key in an object style of the component as well (transitionProperty is enough) to wrap it from the start.',
    component
  )
}

/**
 * In development, warns (once for each component) that a function style of a component with the input
 * memo on gave something else for an input it had kept: it read something besides its props and the theme.
 * `readNames` are the props it read in that call.
 */
export function warnAboutStaleMemo(component: string | undefined, readNames: string): void {
  if (!isDevelopment()) return
  warnOnce(
    `a function style read something besides its props and the theme (props it read: ${readNames}): with the input memo on, it would keep an old style. Make it a function of its props and its theme alone, or turn the memo off for the component (inputMemo: false).`,
    component
  )
}

/** The options of `createStyle` and `configure` that React Native uses; every other option is for the web. */
const NATIVE_OPTIONS = new Set([
  'serverTheme',
  'theme',
  'remBase',
  'lengthKeys',
  'animated',
  'plugins',
  'hasInputMemo',
])

/** In development, warns (once) about the options of `createStyle` or `configure` that React Native does not use, by name. */
export function warnAboutIgnoredOptions(options: object): void {
  if (!isDevelopment()) return
  const ignored = Object.entries(options)
    .filter(([name, value]) => value !== undefined && !NATIVE_OPTIONS.has(name))
    .map(([name]) => name)
  if (ignored.length === 0) return
  warnOnce(
    `the options ${ignored.join(', ')} are for the web, and React Native does not use them: they are ignored. Only serverTheme, theme, remBase, lengthKeys, animated, plugins and hasInputMemo are read.`,
    undefined
  )
}

/** In development, warns (once) that `lengthKeys` is given to `createStyle` or `configure`: it works, and 1.0 removes it. */
export function warnAboutDeprecatedOptions(options: object): void {
  if (!isDevelopment()) return
  if ((options as { lengthKeys?: unknown }).lengthKeys === undefined) return
  warnOnce(
    'lengthKeys is deprecated and will be removed in 1.0; write lengths with px() and rem()',
    undefined
  )
}
