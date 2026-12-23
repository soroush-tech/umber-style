import type { SharedPercent, SharedStyleValue } from '@umber-style/core'
import type { Easing } from './easing'
import type { ToggleProps } from './hosted'
import type { AnimationRange, TimelineAxis } from './timeline'

// The core's types that the declarations of this entry name, so a library that depends on this package
// alone can name them too (#108).
export type {
  Cache,
  LivePercent,
  LiveValue,
  SharedPercent,
  SharedStyleValue,
} from '@umber-style/core'
export type { ToggleProps } from './hosted'

/** A percentage as text: the only text a hybrid value holds. */
export type HybridPercent = SharedPercent

/**
 * A value of a component that both platforms have: put it in a style as it is, read it with `get()`,
 * change it with `set()`. It is the shared value of the animation library on React Native and the style
 * value of the web, and the type has what both have and nothing else: no `.value`, no `jump`, no `on`.
 */
export interface HybridValue<
  V extends number | HybridPercent = number,
> extends SharedStyleValue<V> {
  /** What the value holds now. */
  get(): V
  /** Gives the value `next`. */
  set(next: V): void
}

/** A value that is worked out and not set: a style takes it, `get()` reads it. */
export interface HybridReadonlyValue<
  V extends number | HybridPercent = number,
> extends SharedStyleValue<V> {
  /** What the value holds now. */
  get(): V
}

/** The physics of a spring value: all three are required, as on both platforms. */
export interface HybridSpringOptions {
  /** How hard the spring pulls towards the target, per unit of distance. Above 0. */
  stiffness: number
  /** How much it resists moving, per unit of speed. 0 or more. */
  damping: number
  /** What the spring carries. Above 0. */
  mass: number
}

/** How a value is animated. */
export interface HybridAnimateOptions {
  /** One run, in milliseconds. 0 or more. */
  duration: number
  /** Milliseconds before it starts. Default 0. */
  delay?: number
  /** A description or CSS text. Default `linear`. */
  easing?: Easing | string
}

/** What runs an animation of a value. */
export interface HybridAnimateControls {
  /** Cancels it: the value stays where it is, and `finished` resolves. */
  stop(): void
  /** Resolves when it ends or is stopped; it never rejects. */
  readonly finished: Promise<void>
}

/** The `animate` of a component: it runs a value to a target. */
export type HybridAnimate = (
  value: HybridValue<number>,
  to: number,
  options: HybridAnimateOptions
) => HybridAnimateControls

/** What a platform takes as `ref`: give it to the element as it is, and never read it. */
// oxlint-disable-next-line typescript/no-explicit-any
export type HybridRef = (instance: any) => void

/** What a scroll container takes as `onScroll`: give it to the element as it is, and never call it. */
// oxlint-disable-next-line typescript/no-explicit-any
export type HybridScrollHandler = (event: any) => void

/** What `useScrollProgress` takes. */
export interface HybridScrollOptions {
  /** The scroll container's axis: `block` or `y` (the default), `inline` or `x`. */
  axis?: TimelineAxis
}

/** What a scroll container tells: its place as values, and what to give it so that it does. */
export interface HybridScroll {
  /** Give it to the scroll container as `ref`. */
  readonly ref: HybridRef
  /** Give it to the scroll container as `onScroll`. */
  readonly onScroll: HybridScrollHandler
  /** Which way it scrolls. */
  readonly axis: 'vertical' | 'horizontal'
  /** How far it is scrolled, in pixels. */
  readonly offset: HybridReadonlyValue<number>
  /** How much of the scrollable length is scrolled, 0 to 1. */
  readonly progress: HybridReadonlyValue<number>
}

/** The props an element takes to be measured: spread them on it, and never read them. */
export interface HybridMeasuredProps {
  readonly ref: HybridRef
}

/** The props of an element that is in view: spread them on it, and never read them. `data-umber-in-view` is what a block of `on('enter')` reads. */
export interface HybridInViewProps extends HybridMeasuredProps {
  readonly 'data-umber-in-view'?: ''
}

/** What `useInView` takes. */
export interface HybridInViewOptions {
  /** The scroll container the element is in, from `useScrollProgress`. Without it the window is the scrollport. */
  scroll?: HybridScroll
  /** How much must show: `some` (the default), `all`, or a share from 0 to 1. */
  amount?: 'some' | 'all' | number
  /** Pixels that grow the scrollport on each side (negative shrinks it). Default 0. A number only: CSS text is not the same on both platforms. */
  margin?: number
  /** Whether it goes back to out of view when it leaves, for `data-umber-in-view` too. Default false. */
  repeat?: boolean
}

/** What `useInView` gives. */
export interface HybridInView {
  /** Whether the element is in view now. */
  readonly isInView: boolean
  /** Spread these on the element. */
  readonly props: HybridInViewProps
}

/** How a change of layout is animated on React Native. */
export interface HybridLayoutTransitionOptions {
  /** One change, in milliseconds. 0 or more. */
  duration: number
  /** A description or CSS text. Default `ease`, as `transition()` writes. */
  easing?: Easing | string
  /** Milliseconds before it starts. Default 0. */
  delay?: number
}

/** The props of an element whose change of layout is animated: spread them on it, and never read them. None on the web. */
export interface HybridLayoutTransitionProps {
  // oxlint-disable-next-line typescript/no-explicit-any
  readonly layout?: any
}

/** What `useTimelineProgress` gives. */
export interface HybridTimelineProgress {
  /** How far the animation is, 0 to 1. */
  readonly progress: HybridReadonlyValue<number>
  /** Spread these on the element, for a `view()` timeline. */
  readonly props: HybridMeasuredProps
}

/**
 * A value of the component, made once: a number, or a percentage as text (read at the first render only).
 * There is no unit and no cache to give: a unit is a percentage as text, and the web takes its cache as
 * `@umber-style/motion/react` does.
 */
export declare function useMotionValue(initial: number): HybridValue<number>
export declare function useMotionValue(initial: HybridPercent): HybridValue<HybridPercent>

/**
 * A value that follows `source` with a spring. The three options are required and read at the first
 * render only.
 */
export declare function useSpringValue(
  source: HybridValue<number>,
  options: HybridSpringOptions
): HybridReadonlyValue<number>

/**
 * A value worked out of other values. In shared code `compute` starts with the `'worklet'` directive,
 * reads values with `get()` only and uses plain maths: a call other than `get()` and `Math.*` does not run
 * on the UI thread of React Native.
 */
export declare function useTransformValue(compute: () => number): HybridReadonlyValue<number>

/** The `animate` of the component: it runs a value to a target, and each run is stopped when the component unmounts. */
export declare function useAnimate(): HybridAnimate

/** Whether it is on, a function that flips it, and the props that put it on an element. */
export declare function useToggle(isOnAtFirst?: boolean): [boolean, () => void, ToggleProps]

/** Whether the element that gets `props` is in view, and the props to spread on it. */
export declare function useInView(options?: HybridInViewOptions): HybridInView

/** The scroll position of a scroll container: give `ref` and `onScroll` to it. */
export declare function useScrollProgress(options?: HybridScrollOptions): HybridScroll

/** The progress of an animation over a `scroll()` or `view()` timeline, as a value. A named timeline is a `TypeError`. */
export declare function useTimelineProgress(
  timeline: string,
  scroll: HybridScroll,
  range?: AnimationRange
): HybridTimelineProgress

/**
 * The props that animate a change of layout, for a size a style changes: spread them on each element
 * whose frame changes. On React Native the options are read at the first render; the web reads none.
 */
export declare function useLayoutTransition(
  options: HybridLayoutTransitionOptions
): HybridLayoutTransitionProps
