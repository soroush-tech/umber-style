import { useCallback, useEffect, useMemo, useState } from 'react'
import { useWindowDimensions } from 'react-native'
import {
  measure,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useDerivedValue,
  useSharedValue,
  type DerivedValue,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { IN_VIEW_ATTRIBUTE } from './inView'
import {
  readAxisEdges,
  readIsInView,
  readNativeAxis,
  readNativeRange,
  readNativeTimeline,
  readScrollProgress,
  readScrollShare,
  readViewProgress,
  type AxisEdges,
  type NativeAmount,
  type NativeAxis,
} from './nativeTimeline'
import type { AnimationRange, TimelineAxis } from './timeline'

/**
 * The instance of whatever view a ref is put on: a hook does not know which, and a scroll view and a plain
 * view each take a ref of their own instance only.
 */
// oxlint-disable-next-line typescript/no-explicit-any
type AnyView = any

/** The animated ref of a view, as the animation library makes it. */
export type NativeRef = ReturnType<typeof useAnimatedRef<AnyView>>

/** What a scroll view tells: its place, as shared values, and what to give the scroll view so that it does. */
export interface ScrollProgress {
  /** Give it to the animated scroll view as `ref`. */
  readonly ref: NativeRef
  /** Give it to the animated scroll view as `onScroll` (with `scrollEventThrottle={16}`). */
  readonly onScroll: ReturnType<typeof useAnimatedScrollHandler>
  /** Which way it scrolls. */
  readonly axis: NativeAxis
  /** How far it is scrolled, in pixels. */
  readonly offset: SharedValue<number>
  /** How much of the scrollable length is scrolled, 0 to 1 (0 until it scrolls, and when it cannot). */
  readonly progress: DerivedValue<number>
}

/** What `useScrollProgress` takes. */
export interface ScrollProgressOptions {
  /** The scroll view's axis: `block` or `y` (the default), `inline` or `x`. */
  axis?: TimelineAxis
}

/**
 * The scroll position of an animated scroll view as shared values: its offset and its progress from 0
 * to 1. Spread nothing: give `ref` and `onScroll` to the scroll view, and the values to the hooks and
 * the styles that follow it. The values are set by the scroll events, so they are 0 until it scrolls.
 */
export function useScrollProgress(options: ScrollProgressOptions = {}): ScrollProgress {
  const axis = readNativeAxis(options.axis)
  const ref = useAnimatedRef<AnyView>()
  const offset = useSharedValue(0)
  const viewport = useSharedValue(0)
  const content = useSharedValue(0)
  const isHorizontal = axis === 'horizontal'
  const onScroll = useAnimatedScrollHandler((event) => {
    const { contentOffset, contentSize, layoutMeasurement } = event
    offset.value = isHorizontal ? contentOffset.x : contentOffset.y
    viewport.value = isHorizontal ? layoutMeasurement.width : layoutMeasurement.height
    content.value = isHorizontal ? contentSize.width : contentSize.height
  })
  const progress = useDerivedValue(() =>
    readScrollShare(offset.value, content.value, viewport.value)
  )
  return { ref, onScroll, axis, offset, progress }
}

/** The props a view takes to be measured: put them on the element, as `{...props}`. */
export interface MeasuredProps {
  readonly ref: NativeRef
  readonly onLayout: () => void
}

/** The props of an element that is in view: the ones of `MeasuredProps`, and `data-umber-in-view` once it is. */
export interface InViewProps extends MeasuredProps {
  readonly 'data-umber-in-view'?: ''
}

/** What `useInView` takes. */
export interface NativeInViewOptions {
  /** The scroll view the element is in, from `useScrollProgress`. Without it the window is the scrollport. */
  scroll?: ScrollProgress
  /** How much must show: `some` (the default), `all`, or a share from 0 to 1. */
  amount?: NativeAmount
  /** Pixels that grow the scrollport on each side (negative shrinks it). Default 0. */
  margin?: number
  /** Whether it goes back to out of view when it leaves, for `data-umber-in-view` too. Default false: once in view, the attribute stays. */
  repeat?: boolean
}

/** What `useInView` gives. */
export interface NativeInView {
  /** Whether the element is in view now: false until it comes into view, and again when it leaves. */
  readonly isInView: boolean
  /** Put these on the element. `data-umber-in-view` is what a block of `on('enter')` reads. */
  readonly props: InViewProps
}

/** Where a subject is, measured when it lays out, and how far it is from the start of the scrollport now. */
interface Subject {
  readonly props: MeasuredProps
  /** The subject's edges along the axis, `start` counted from the start of the scrolled content. */
  readonly edges: SharedValue<AxisEdges>
  /** The distance of the subject's start from the start of the scrollport now. */
  readonly start: DerivedValue<number>
}

const NOT_MEASURED: AxisEdges = { start: 0, size: 0, viewport: 0 }

/**
 * Measures the element that gets `props`, on the UI thread, each time it lays out (and not on each
 * scroll: its place in the scrolled content is kept, and the scroll offset is taken off it). Outside a
 * scroll view the window is the scrollport and the element is measured at each layout only.
 */
function useSubject(scroll: ScrollProgress | undefined): Subject {
  const ref = useAnimatedRef<AnyView>()
  const { width, height } = useWindowDimensions()
  const windowSize = useSharedValue({ width, height })
  const layouts = useSharedValue(0)
  const edges = useSharedValue(NOT_MEASURED)
  const axis = scroll?.axis ?? 'vertical'
  // A worklet holds each variable it names as a whole, and the scroll handler cannot be copied to the UI thread.
  const scrollRef = scroll?.ref
  const offset = scroll?.offset
  useEffect(() => {
    windowSize.value = { width, height }
  }, [windowSize, width, height])
  const onLayout = useCallback(() => {
    layouts.value += 1
  }, [layouts])
  useAnimatedReaction(
    () => layouts.value,
    (count) => {
      const subject = count === 0 ? null : measure(ref)
      if (subject === null) return
      const scroller = scrollRef === undefined ? null : measure(scrollRef)
      const measured = readAxisEdges(subject, scroller ?? undefined, windowSize.value, axis)
      edges.value = { ...measured, start: measured.start + (offset?.value ?? 0) }
    }
  )
  const start = useDerivedValue(() => edges.value.start - (offset?.value ?? 0))
  return { props: { ref, onLayout }, edges, start }
}

/**
 * Whether the element that gets `props` is in view of its scroll view, as state, and the props that tell
 * a style so (`data-umber-in-view`, which `on('enter')` runs on: the binding takes it as a state of the
 * element). The model: the element is measured against the scroll view, or the window, each time it lays
 * out; after that only the scroll offset is read, so it is cheap to follow, and it is told wrong where an
 * element moves with no layout (a transform, a scroll view inside a scroll view that is not this one).
 */
export function useInView(options: NativeInViewOptions = {}): NativeInView {
  const { scroll, amount = 'some', margin = 0, repeat = false } = options
  const subject = useSubject(scroll)
  const [{ isInView, hasEntered }, setState] = useState({ isInView: false, hasEntered: false })
  const update = useCallback((isIn: boolean) => {
    setState((held) => ({ isInView: isIn, hasEntered: held.hasEntered || isIn }))
  }, [])
  useAnimatedReaction(
    () => {
      const { size, viewport } = subject.edges.value
      return readIsInView(subject.start.value, size, viewport, amount, margin)
    },
    (current, previous) => {
      if (current !== (previous ?? false)) scheduleOnRN(update, current)
    }
  )
  const isOn = repeat ? isInView : hasEntered
  return {
    isInView,
    props: isOn ? { ...subject.props, [IN_VIEW_ATTRIBUTE]: '' } : subject.props,
  }
}

/** What `useTimelineProgress` gives. */
export interface TimelineProgress {
  /** How far the animation is, 0 to 1: over the scroll view for `scroll()`, over the element's way through it for `view()`. */
  readonly progress: DerivedValue<number>
  /** Put these on the element, for a `view()` timeline (`scroll()` does not need them). */
  readonly props: MeasuredProps
}

/**
 * The progress of an animation over a `scroll()` or `view()` timeline, as a shared value: the scroll
 * offset of `scroll`, run through the calculation of the web's range (`cover`, `contain`, `entry`, `exit`
 * and percentages). Put it in a style, or work another value out of it with `useTransformValue`. Throws
 * a `TypeError` for a timeline that is not one of the two. What is read of the web's timelines: the kind and
 * the range; the axis is the scroll view's own, the source and the inset are not read, `entry-crossing`
 * and `exit-crossing` are `entry` and `exit`, and a `view()` is told where its element is when it lays
 * out, as for `useInView`.
 */
export function useTimelineProgress(
  timeline: string,
  scroll: ScrollProgress,
  range?: AnimationRange
): TimelineProgress {
  const read = readNativeTimeline(timeline)
  if (read === undefined) {
    throw new TypeError(
      `useTimelineProgress(): "${timeline}" is not a scroll() or view() timeline; a named timeline runs on the web only.`
    )
  }
  const { kind } = read
  // Out of `scroll`, whose handler a worklet cannot hold (`useSubject`).
  const { progress: share } = scroll
  const subject = useSubject(scroll)
  const { start = 'normal', end = 'normal' } = range ?? {}
  const native = useMemo(() => readNativeRange({ start, end }), [start, end])
  const progress = useDerivedValue(() => {
    if (kind === 'scroll') return readScrollProgress(share.value, native)
    const { size, viewport } = subject.edges.value
    return viewport === 0 ? 0 : readViewProgress(subject.start.value, size, viewport, native)
  })
  return { progress, props: subject.props }
}
