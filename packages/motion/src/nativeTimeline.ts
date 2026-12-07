import type { AnimationRange, RangeName, RangeValue, TimelineAxis } from './timeline'

/** Which way a scroll view scrolls: the vertical axis (`block`, `y`) or the horizontal one (`inline`, `x`). */
export type NativeAxis = 'vertical' | 'horizontal'

/** What `scroll()` or `view()` text says, as far as React Native runs it: `scroll` is the progress of the scroll view, `view` the progress of the element through it. */
export interface NativeTimeline {
  readonly kind: 'scroll' | 'view'
}

/** One end of a range, read: a share of a named range of the timeline (`cover` is the whole of a view timeline). */
export interface NativeRangeEnd {
  readonly name: RangeName | 'normal'
  /** 0 to 1 and beyond: `25%` is 0.25. */
  readonly share: number
}

/** The part of a timeline an animation plays over, read. */
export interface NativeRange {
  readonly start: NativeRangeEnd
  readonly end: NativeRangeEnd
}

const TIMELINE_PATTERN = /^(scroll|view)\(.*\)$/

/**
 * The timeline that `text` (what `scroll()` and `view()` return) names, or undefined for anything else
 * (`auto`, `none`, a named timeline). Its axis, its source (`nearest`, `root`, `self`) and the inset of a
 * view timeline are not read: React Native has one scroll view for a timeline, the one it is given, which
 * has its own axis, and no inset.
 */
export function readNativeTimeline(text: string): NativeTimeline | undefined {
  const match = TIMELINE_PATTERN.exec(text.trim())
  return match === null ? undefined : { kind: match[1] as 'scroll' | 'view' }
}

/** The axis of a scroll view as `axis` names it: `x` and `inline` are horizontal, anything else, and none, vertical. */
export function readNativeAxis(axis?: TimelineAxis): NativeAxis {
  return axis === 'x' || axis === 'inline' ? 'horizontal' : 'vertical'
}

/** One end of a range: `normal`, a percentage, or a named range and a percentage, read. */
function readRangeEnd(value: RangeValue, fallback: number): NativeRangeEnd {
  if (value === 'normal') return { name: 'normal', share: fallback }
  const [first, second] = value.split(' ')
  if (second === undefined) return { name: 'normal', share: Number.parseFloat(first) / 100 }
  return { name: first as RangeName, share: Number.parseFloat(second) / 100 }
}

/** The range `range` as the maths takes it; with none, the whole timeline. */
export function readNativeRange(range?: AnimationRange): NativeRange {
  return {
    start: readRangeEnd(range?.start ?? 'normal', 0),
    end: readRangeEnd(range?.end ?? 'normal', 1),
  }
}

/** The share of 0..1 that `value` is between `from` and `to`, 0 and 1 outside; 1 when the two are the same. */
function clampShare(from: number, to: number, value: number): number {
  if (from === to) return value >= to ? 1 : 0
  return Math.min(Math.max((value - from) / (to - from), 0), 1)
}

/**
 * The progress of an animation over a scroll timeline: where the scroll view is (0 to 1, the share of its
 * scrollable length) between the start and the end of the range. A named range has no meaning on a scroll
 * timeline, which has only its whole, so `cover 25%` is read as `25%`. A worklet.
 */
export function readScrollProgress(position: number, range: NativeRange): number {
  'worklet'
  return clampShare(range.start.share, range.end.share, position)
}

/**
 * Where the start edge of the subject is (`start`, in pixels from the start of the scrollport, which is
 * negative above it) when the named range `name` is at `share`, for a subject of `size` in a scrollport of
 * `viewport`. `cover` runs from the subject's start edge at the end of the scrollport to its end edge at the
 * start of it; `entry` is the first part of that and `exit` the last; `contain` is the time it is all inside.
 * The `-crossing` ranges are read as `entry` and `exit`: they differ only for a subject longer than the
 * scrollport. A worklet.
 */
function readEdge(name: RangeName | 'normal', share: number, size: number, viewport: number) {
  'worklet'
  let from = viewport
  let to = -size
  if (name === 'entry' || name === 'entry-crossing') to = viewport - size
  else if (name === 'exit' || name === 'exit-crossing') from = 0
  else if (name === 'contain') {
    from = viewport - size
    to = 0
  }
  return from + (to - from) * share
}

/**
 * The progress of an animation over a view timeline: how far the subject has moved through the scrollport
 * between the start and the end of the range. `start` is the distance of the subject's start edge from the
 * start of the scrollport (what a measure of the subject, less one of the scroll view, gives), `size` its
 * length and `viewport` the scrollport's, all along the axis. A worklet.
 */
export function readViewProgress(
  start: number,
  size: number,
  viewport: number,
  range: NativeRange
): number {
  'worklet'
  const { start: from, end: to } = range
  const first = readEdge(from.name, from.share, size, viewport)
  const last = readEdge(to.name, to.share, size, viewport)
  // The subject moves towards the start of the scrollport, so its edge falls while the progress grows.
  return clampShare(0, first - last, first - start)
}

/** The box of a view as `measure` of the animation library reports it: its place in the window, and its size. */
export interface MeasuredBox {
  readonly pageX: number
  readonly pageY: number
  readonly width: number
  readonly height: number
}

/** The window's size, for a subject that is not in a scroll view. */
export interface WindowSize {
  readonly width: number
  readonly height: number
}

/** A subject along one axis: where it starts in the scrollport, how long it is, and how long the scrollport is. */
export interface AxisEdges {
  readonly start: number
  readonly size: number
  readonly viewport: number
}

/**
 * The edges of `subject` along `axis`, in the scrollport that `scroller` measures, or in the window when
 * there is no scroll view. A worklet.
 */
export function readAxisEdges(
  subject: MeasuredBox,
  scroller: MeasuredBox | undefined,
  window: WindowSize,
  axis: NativeAxis
): AxisEdges {
  'worklet'
  const isVertical = axis === 'vertical'
  const place = (box: MeasuredBox) => (isVertical ? box.pageY : box.pageX)
  const length = (box: WindowSize | MeasuredBox) => (isVertical ? box.height : box.width)
  const scrollport = scroller ?? window
  return {
    start: place(subject) - (scroller === undefined ? 0 : place(scroller)),
    size: length(subject),
    viewport: length(scrollport),
  }
}

/** How much of the subject must show for it to be in view: any of it, all of it, or a share from 0 to 1. */
export type NativeAmount = 'some' | 'all' | number

/**
 * Whether a subject that starts at `start` and is `size` long is in a scrollport of `viewport`, grown by
 * `margin` on each side (negative shrinks it). `some` is any part of it inside (a touching edge is not),
 * `all` the whole of it, a number that share of its length. A worklet.
 */
export function readIsInView(
  start: number,
  size: number,
  viewport: number,
  amount: NativeAmount,
  margin: number
): boolean {
  'worklet'
  const first = -margin
  const last = viewport + margin
  const end = start + size
  if (amount === 'all') return start >= first && end <= last
  const visible = Math.min(end, last) - Math.max(start, first)
  const needed = amount === 'some' ? 0 : amount * size
  return start < last && end > first && visible >= needed
}

/** How much of a scroll view has been scrolled, 0 to 1: `offset` of `content` less `viewport`, the length it can scroll. 0 when it cannot scroll. A worklet. */
export function readScrollShare(offset: number, content: number, viewport: number): number {
  'worklet'
  const scrollable = content - viewport
  return scrollable > 0 ? Math.min(Math.max(offset / scrollable, 0), 1) : 0
}
