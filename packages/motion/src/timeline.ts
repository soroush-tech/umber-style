/** An axis of a scroll or view timeline. */
export type TimelineAxis = 'block' | 'inline' | 'x' | 'y'

/** The dashed name of a named timeline: `--section`. */
export type TimelineName = `--${string}`

/** What a `scroll()` timeline watches: the nearest scroller, the root, or the element itself. */
export type ScrollSource = 'nearest' | 'root' | 'self'

/** A timeline for `animation({ timeline })`: the document's (`auto`), none, a named one, or an anonymous `scroll()` or `view()`. */
export type AnimationTimeline =
  | 'auto'
  | 'none'
  | TimelineName
  | `scroll(${string})`
  | `view(${string})`

/** The named ranges of a view timeline. */
export type RangeName = 'cover' | 'contain' | 'entry' | 'exit' | 'entry-crossing' | 'exit-crossing'

/** One end of a range: `normal`, a percentage (`25%`), or a named range with a percentage (`cover 10%`). */
export type RangeValue = 'normal' | `${number}%` | `${RangeName} ${number}%`

/** The part of a timeline an animation plays over, as the two longhands `animation-range-start` and `-end` take it. */
export interface AnimationRange {
  start: RangeValue
  end: RangeValue
}

/** The style of a named view timeline, on its subject: only what differs from the defaults. */
export type ViewTimelineStyle = {
  viewTimelineName: TimelineName
  viewTimelineAxis?: TimelineAxis
  viewTimelineInset?: string
}

/** The style of a named scroll timeline, on its scroller: only what differs from the default. */
export type ScrollTimelineStyle = {
  scrollTimelineName: TimelineName
  scrollTimelineAxis?: TimelineAxis
}

/** The style that makes timelines of descendants visible here, on a common ancestor. */
export type TimelineScopeStyle = {
  timelineScope: string
}

const NAME_PATTERN = /^--[\w-]+$/
const PERCENT_PATTERN = /^-?\d+(?:\.\d+)?%$/
const RANGE_NAMES: ReadonlySet<string> = new Set([
  'cover',
  'contain',
  'entry',
  'exit',
  'entry-crossing',
  'exit-crossing',
])

/** `normal`, a percentage, or a range name, one space and a percentage. */
function isRangeValue(value: string): boolean {
  if (value === 'normal' || PERCENT_PATTERN.test(value)) return true
  const parts = value.split(' ')
  return parts.length === 2 && RANGE_NAMES.has(parts[0]) && PERCENT_PATTERN.test(parts[1])
}

/** Throws a `TypeError` for text that is not a dashed identifier: `--` and then letters, digits, `-` or `_`. */
export function assertTimelineName(name: string): asserts name is TimelineName {
  if (!NAME_PATTERN.test(name)) {
    throw new TypeError(
      `"${name}" is not a timeline name: use a dashed identifier such as "--section".`
    )
  }
}

/** Throws a `TypeError` for text that is not a range value. */
export function assertRangeValue(value: string): asserts value is RangeValue {
  if (!isRangeValue(value)) {
    throw new TypeError(
      `"${value}" is not a range: use "normal", a percentage such as "25%", or a name and a percentage such as "cover 10%" (names: cover, contain, entry, exit, entry-crossing, exit-crossing).`
    )
  }
}

/** The parts of a function's argument list, without the ones that are the default. */
const args = (parts: (string | false)[]): string => parts.filter(Boolean).join(' ')

/**
 * The anonymous timeline of a scroller's scroll position, as text for `animation({ timeline })`.
 * `block` and `nearest`, the defaults, are left out: `scroll()`, `scroll(y)`, `scroll(root y)`.
 */
export function scroll(
  options: { source?: ScrollSource; axis?: TimelineAxis } = {}
): `scroll(${string})` {
  const { source = 'nearest', axis = 'block' } = options
  return `scroll(${args([source !== 'nearest' && source, axis !== 'block' && axis])})`
}

/**
 * The anonymous timeline of an element's visibility in its scroller, as text for
 * `animation({ timeline })`. `block` and `auto`, the defaults, are left out: `view()`, `view(x 10px auto)`.
 */
export function view(options: { axis?: TimelineAxis; inset?: string } = {}): `view(${string})` {
  const { axis = 'block', inset = 'auto' } = options
  return `view(${args([axis !== 'block' && axis, inset !== 'auto' && inset])})`
}

/** The style that names the view timeline of its element, to put on the subject. */
export function viewTimeline(
  name: TimelineName,
  options: { axis?: TimelineAxis; inset?: string } = {}
): ViewTimelineStyle {
  assertTimelineName(name)
  const { axis = 'block', inset = 'auto' } = options
  return {
    viewTimelineName: name,
    ...(axis !== 'block' && { viewTimelineAxis: axis }),
    ...(inset !== 'auto' && { viewTimelineInset: inset }),
  }
}

/** The style that names the scroll timeline of its element, to put on the scroller. */
export function scrollTimeline(
  name: TimelineName,
  options: { axis?: TimelineAxis } = {}
): ScrollTimelineStyle {
  assertTimelineName(name)
  const { axis = 'block' } = options
  return { scrollTimelineName: name, ...(axis !== 'block' && { scrollTimelineAxis: axis }) }
}

/** The style that scopes named timelines to this element, so that its descendants and their siblings can use them: to put on a common ancestor. */
export function timelineScope(first: TimelineName, ...rest: TimelineName[]): TimelineScopeStyle {
  const names = [first, ...rest]
  names.forEach(assertTimelineName)
  return { timelineScope: names.join(', ') }
}
