// The core's types that the declarations of this package name, so a library that depends on this
// package alone can name them too (#108).
export type {
  Cache,
  LivePercent,
  LiveValue,
  StateKey,
  WebNested,
  WebProperties,
  WebStyleObject,
} from '@umber-style/core'
export { animate } from './animate'
export type {
  AnimatableValue,
  AnimateControls,
  AnimateElementKeyframes,
  AnimateOptions,
  AnimateValueOptions,
  AnimateValueTarget,
  SequenceAt,
  SequenceOptions,
  SequenceSegment,
  SequenceSegmentOptions,
} from './animateOptions'
export { animation, animations } from './animation'
export type {
  AnimationComposition,
  AnimationDirection,
  AnimationFill,
  AnimationOptions,
  AnimationStyle,
  ReducedAnimationStyle,
} from './animation'
export type {
  BezierEasing,
  BounceEasing,
  Easing,
  HoldEasing,
  LinearEasing,
  LinearPoint,
  OvershootEasing,
  PhysicsEasing,
  SpringEasing,
  StepPosition,
  StepsEasing,
  WiggleEasing,
} from './easing'
export { fromCss, toCss } from './easingCss'
export { bounce, cubicBezier, hold, linear, overshoot, spring, steps, wiggle } from './easingValues'
export type { LinearStopInput } from './easingValues'
export { anticipate, mirrorEasing, reverseEasing } from './easingHelpers'
export { evaluate } from './evaluate'
export { cancelFrame, frame, frameData, startManualClock, time } from './frame'
export type { FrameData, FrameFunction, ManualClock } from './frame'
export { observeInView } from './inView'
export { clamp, interpolate, mix, progress, wrap } from './interpolate'
export type { InterpolateOptions } from './interpolate'
export {
  bounces,
  circIn,
  circInOut,
  circOut,
  circOutIn,
  cubicIn,
  cubicInOut,
  cubicOut,
  cubicOutIn,
  easeIn,
  easeInBack,
  easeInOut,
  easeInOutBack,
  easeOut,
  easeOutBack,
  expoIn,
  expoInOut,
  expoOut,
  expoOutIn,
  overshoots,
  quadIn,
  quadInOut,
  quadOut,
  quadOutIn,
  quartIn,
  quartInOut,
  quartOut,
  quartOutIn,
  quintIn,
  quintInOut,
  quintOut,
  quintOutIn,
  sineIn,
  sineInOut,
  sineOut,
  sineOutIn,
  springs,
  wiggles,
} from './presets'
export type { ReduceMotion } from './reduce'
export { stagger } from './stagger'
export type { StaggerDelay, StaggerFrom, StaggerOptions } from './stagger'
export { followValue } from './followValue'
export type { FollowValueOptions } from './followValue'
export { mapValue, transformValue } from './derivedValue'
export type { AnyStyleValue, MapTextOptions, MapValueOptions } from './derivedValue'
export { springValue } from './springValue'
export type { SpringValueOptions } from './springValue'
export { styleValue } from './styleValue'
export type {
  StyleValue,
  StyleValueCacheOption,
  StyleValueEvent,
  StyleValueInput,
  StyleValueOptions,
} from './styleValue'
export type { MotionTime } from './time'
export { scroll, scrollTimeline, timelineScope, view, viewTimeline } from './timeline'
export type {
  AnimationRange,
  AnimationTimeline,
  RangeName,
  RangeValue,
  ScrollSource,
  ScrollTimelineStyle,
  TimelineAxis,
  TimelineName,
  TimelineScopeStyle,
  ViewTimelineStyle,
} from './timeline'
export { progressAt } from './timing'
export type { FillMode, IterationProgress, PlayDirection, Timing } from './timing'
export { transition, transitions } from './transition'
export { on, toggle } from './trigger'
export type {
  EnterOptions,
  OnOptions,
  OnValues,
  StateOnStyle,
  StateTrigger,
  ToggleOnStyle,
} from './trigger'
export type { TransitionOptions, TransitionStyle } from './transition'
