'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { isDevelopment } from '@umber-style/core'
import { inView } from './inViewElement'
import type { WebScroll } from './hybridScroll'
import {
  useAnimate as useWebAnimate,
  useMotionValue as useWebMotionValue,
  useSpringValue as useWebSpringValue,
  useTransformValue as useWebTransformValue,
} from './react'
import type {
  HybridAnimate,
  HybridInView,
  HybridInViewOptions,
  HybridInViewProps,
  HybridLayoutTransitionOptions,
  HybridLayoutTransitionProps,
  HybridPercent,
  HybridReadonlyValue,
  HybridSpringOptions,
  HybridValue,
} from './react-hybrid.types'
import type { AnimateOptions } from './animateOptions'
import type { StyleValue } from './styleValue'

export { useToggle } from './react'
export {
  useWebScrollProgress as useScrollProgress,
  useWebTimelineProgress as useTimelineProgress,
} from './hybridScroll'
export type * from './react-hybrid.types'

/**
 * A value of the component, made once: a number, or a percentage as text. It is `useMotionValue` of
 * `@umber-style/motion/react` with no options: the cache is the nearest `CacheProvider`'s.
 */
export function useMotionValue(initial: number): HybridValue<number>
export function useMotionValue(initial: HybridPercent): HybridValue<HybridPercent>
export function useMotionValue(
  initial: number | HybridPercent
): HybridValue<number | HybridPercent> {
  return useWebMotionValue(initial as number) as unknown as HybridValue<number | HybridPercent>
}

/** A value that follows `source` with a spring: `useSpringValue` of `@umber-style/motion/react`, with the three options of both platforms. */
export function useSpringValue(
  source: HybridValue<number>,
  options: HybridSpringOptions
): HybridReadonlyValue<number> {
  const { stiffness, damping, mass } = options
  return useWebSpringValue(source as unknown as StyleValue, { stiffness, damping, mass })
}

/** Whether `compute` starts with the `'worklet'` directive, in the text the engine gives it back as. */
const WORKLET_DIRECTIVE = /^[^{]*\{\s*(['"])worklet\1/

let hasWarnedWorklet = false

/**
 * In development, warns once when `compute` does not start with the `'worklet'` directive: the web does
 * not need it, React Native does, and a source that runs on both is wrong on one of them without it. What
 * `isDevelopment()` reads is written out in front of it, so that a bundler that writes in production for
 * `process.env.NODE_ENV` leaves the check and its text out of the bundle.
 */
function warnWithoutWorklet(compute: () => number): void {
  if (
    hasWarnedWorklet ||
    typeof process !== 'object' ||
    process.env == null ||
    process.env.NODE_ENV === 'production' ||
    !isDevelopment()
  ) {
    return
  }
  if (WORKLET_DIRECTIVE.test(String(compute))) return
  hasWarnedWorklet = true
  console.warn(
    "[umber-style] useTransformValue() of @umber-style/motion/react-hybrid: the function does not start with the 'worklet' directive. It is not needed on the web, but React Native runs it on the UI thread and needs it: make it the first statement (function () { 'worklet'; ... }) so that one source runs on both. The rule hybrid-transform of @umber-style/eslint-plugin reports it and adds it."
  )
}

/** A value worked out of other values: `useTransformValue` of `@umber-style/motion/react`, which warns in development when `compute` has no `'worklet'` directive. */
export function useTransformValue(compute: () => number): HybridReadonlyValue<number> {
  // The `compute` of the first render, as the hook reads it, checked once the component mounts.
  const first = useRef(compute)
  useEffect(() => warnWithoutWorklet(first.current), [])
  return useWebTransformValue(compute)
}

/** The `animate` of the component, for a value only: the scoped `animate` of `@umber-style/motion/react`, which stops each run when the component unmounts. */
export function useAnimate(): HybridAnimate {
  const animate = useWebAnimate()
  return useMemo(
    () => (value, to, options) => {
      const controls = animate(value as unknown as StyleValue, to, options as AnimateOptions)
      return { stop: () => controls.stop(), finished: controls.finished }
    },
    [animate]
  )
}

/**
 * Whether the element that gets `props` is in view, as state, and the props to spread on it: a callback
 * ref and `data-umber-in-view` once it is (or, with `repeat`, while it is). It listens through
 * `inView`, in the scroll container of `scroll` when there is one, with `margin` in pixels.
 */
export function useInView(options: HybridInViewOptions = {}): HybridInView {
  const { scroll, amount = 'some', margin = 0, repeat = false } = options
  const [element, setElement] = useState<Element | null>(null)
  const [state, setState] = useState({ isInView: false, hasEntered: false })
  const root = (scroll as WebScroll | undefined)?.element ?? null
  const isWaiting = scroll !== undefined && root === null
  useEffect(() => {
    if (element === null || isWaiting) return undefined
    return inView(
      element,
      () => {
        setState({ isInView: true, hasEntered: true })
        return () => setState((held) => ({ ...held, isInView: false }))
      },
      { root: root ?? undefined, margin: `${margin}px`, amount }
    )
  }, [element, root, isWaiting, amount, margin])
  const { isInView, hasEntered } = state
  const isOn = repeat ? isInView : hasEntered
  const props: HybridInViewProps = useMemo(
    () => (isOn ? { ref: setElement, 'data-umber-in-view': '' } : { ref: setElement }),
    [isOn]
  )
  return { isInView, props }
}

/** No props: what `useLayoutTransition` gives on the web. */
const NO_LAYOUT_PROPS: HybridLayoutTransitionProps = Object.freeze({})

/**
 * No props to spread on the web: a size that pushes content animates by the `transition` of its style
 * there, and the options are not read.
 */
export function useLayoutTransition(
  _options: HybridLayoutTransitionOptions
): HybridLayoutTransitionProps {
  return NO_LAYOUT_PROPS
}
