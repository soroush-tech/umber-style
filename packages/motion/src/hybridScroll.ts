import { useCallback, useEffect, useMemo, useRef, useState, type UIEvent } from 'react'
import { cancelFrame, frame } from './frame'
import { useMotionValue } from './react'
import {
  readAxisEdges,
  readNativeAxis,
  readNativeRange,
  readNativeTimeline,
  readScrollProgress,
  readScrollShare,
  readViewProgress,
  type NativeAxis,
} from './nativeTimeline'
import type {
  HybridMeasuredProps,
  HybridReadonlyValue,
  HybridScroll,
  HybridScrollOptions,
  HybridTimelineProgress,
} from './react-hybrid.types'
import type { StyleValue } from './styleValue'
import type { AnimationRange } from './timeline'

/** The scroll of the web: what `HybridScroll` says, and what the other hooks need of it. */
export interface WebScroll extends HybridScroll {
  /** The scroll container, or null until it is rendered (state: the hooks that read it run again when it appears). */
  readonly element: HTMLElement | null
  /** What runs after each write of `offset` and `progress`, in the frame of the scroll. */
  readonly listeners: Set<() => void>
}

/**
 * The scroll position of a scroll container as two values, for the web: its offset and its progress from
 * 0 to 1. `ref` is a callback ref, `onScroll` a React handler. A scroll event only reads the numbers; the
 * values are written once in the next frame, however many events came before it.
 */
export function useWebScrollProgress(options: HybridScrollOptions = {}): WebScroll {
  const axis: NativeAxis = readNativeAxis(options.axis)
  const [element, setElement] = useState<HTMLElement | null>(null)
  const offset = useMotionValue(0)
  const progress = useMotionValue(0)
  const [listeners] = useState(() => new Set<() => void>())
  const pending = useRef({ offset: 0, content: 0, viewport: 0 })
  const frame = useRef(0)
  const isHorizontal = axis === 'horizontal'
  const onScroll = useCallback(
    ({ currentTarget }: UIEvent<HTMLElement>) => {
      const { scrollLeft, scrollTop, scrollWidth, scrollHeight, clientWidth, clientHeight } =
        currentTarget
      pending.current = isHorizontal
        ? { offset: scrollLeft, content: scrollWidth, viewport: clientWidth }
        : { offset: scrollTop, content: scrollHeight, viewport: clientHeight }
      if (frame.current !== 0) return
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        const { offset: at, content, viewport } = pending.current
        offset.set(at)
        progress.set(readScrollShare(at, content, viewport))
        for (const listener of listeners) listener()
      })
    },
    [isHorizontal, offset, progress, listeners]
  )
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  return useMemo(
    () => ({
      ref: setElement as HybridScroll['ref'],
      onScroll,
      axis,
      offset: offset as HybridReadonlyValue<number>,
      progress: progress as HybridReadonlyValue<number>,
      element,
      listeners,
    }),
    [setElement, onScroll, axis, offset, progress, element, listeners]
  )
}

/**
 * The progress of an animation over a `scroll()` or `view()` timeline, for the web, worked out in
 * JavaScript from the scroll container's own events: the progress of the container for `scroll()`, the
 * place of the element, measured with `getBoundingClientRect`, for `view()`. It is main-thread work where
 * a CSS timeline in a style is not: a page that is for the web only is better with `scroll()` or `view()`
 * in the style. Throws a `TypeError` for a timeline that is not one of the two.
 */
export function useWebTimelineProgress(
  timeline: string,
  scroll: HybridScroll,
  range?: AnimationRange
): HybridTimelineProgress {
  const read = readNativeTimeline(timeline)
  if (read === undefined) {
    throw new TypeError(
      `useTimelineProgress(): "${timeline}" is not a scroll() or view() timeline; a named timeline is a style for the web only.`
    )
  }
  const { kind } = read
  const { element, listeners, axis, progress: share } = scroll as WebScroll
  const [subject, setSubject] = useState<Element | null>(null)
  const progress = useMotionValue(0) as StyleValue
  const { start = 'normal', end = 'normal' } = range ?? {}
  const native = useMemo(() => readNativeRange({ start, end }), [start, end])
  useEffect(() => {
    /** The progress now. For `view()` it reads the layout. */
    const measure = (): number => {
      if (kind === 'scroll') return readScrollProgress(share.get(), native)
      const box = toBox(subject as Element)
      const scroller = element === null ? undefined : toBox(element)
      const window = { width: globalThis.innerWidth, height: globalThis.innerHeight }
      const edges = readAxisEdges(box, scroller, window, axis)
      return edges.viewport === 0
        ? 0
        : readViewProgress(edges.start, edges.size, edges.viewport, native)
    }
    if (kind === 'view' && subject === null) return
    const update = () => progress.set(measure())
    let first = 0
    const writeFirst = () => progress.set(first)
    // The first measurement of an element waits for a frame, so that set-up forces no layout, and its
    // write for the render step, so that several elements are measured in one layout.
    const readFirst = () => {
      first = measure()
      frame.render(writeFirst, false, true)
    }
    if (kind === 'scroll') update()
    else frame.read(readFirst)
    listeners.add(update)
    return () => {
      cancelFrame(readFirst)
      listeners.delete(update)
    }
  }, [kind, native, subject, element, axis, share, listeners, progress])
  const props: HybridMeasuredProps = useMemo(
    () => ({ ref: setSubject as HybridMeasuredProps['ref'] }),
    []
  )
  return { progress: progress as HybridReadonlyValue<number>, props }
}

/** The box of `element` as the maths of the timelines takes it: its place in the window, and its size. */
function toBox(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { pageX: left, pageY: top, width, height }
}
