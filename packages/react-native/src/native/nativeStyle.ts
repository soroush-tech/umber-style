import type { ImageStyle, TextStyle, ViewStyle } from 'react-native'
import type { LENGTH_KEYS } from './units'

/** What a style of any one component takes: a view, a text or an image. */
type ComponentStyle = ViewStyle | TextStyle | ImageStyle

type KeyOf<S> = S extends unknown ? keyof S : never

/** The type of `K` in the members of `S` that have it. */
type ValueOf<S, K extends PropertyKey> = S extends unknown
  ? K extends keyof S
    ? S[K]
    : never
  : never

/**
 * A style for React Native: the keys of the platform's view, text and image styles, each with the value
 * type of the platform. Nothing is nested, and there is no `label`: a key that is not the platform's is
 * an error in an object literal.
 */
export type NativeStyleObject = {
  [K in KeyOf<ComponentStyle>]?: ValueOf<ComponentStyle, K>
} & NativeMotionStyle

/** A length in `em`: what `em()` writes, or the same written by hand. */
type Em = `${number}em`

/** An offset whose `width` and `height` may also be in `em`. */
type EmOffset<V> = V extends object
  ? { [K in keyof V]: K extends 'width' | 'height' ? V[K] | Em : V[K] }
  : V

/** An item of `transform` whose translations may also be in `em`; a key the item cannot have stays so. */
type EmTransformItem<I> = I extends unknown
  ? {
      [K in keyof I]: K extends 'translateX' | 'translateY'
        ? [NonNullable<I[K]>] extends [never]
          ? I[K]
          : I[K] | Em
        : I[K]
    }
  : never

/** The list form of `transform` with `em` in its translations; the text form as it is. */
type EmTransform<V> = V extends readonly (infer I)[] ? readonly EmTransformItem<I>[] : V

/**
 * The style of a styled component on React Native, in its styles and its `style` prop: `NativeStyleObject`,
 * with a length in `em` (`em()`, or `'1.5em'`) also taken where it is read against the font size: the length
 * keys, `width` and `height` of the shadow offsets, and the translations of a `transform` list. A style
 * sheet, `css()` and `apply()` take `NativeStyleObject`: there is no element to read an `em` against.
 */
export type NativeElementStyle = {
  [K in keyof NativeStyleObject]?: K extends (typeof LENGTH_KEYS)[number]
    ? NativeStyleObject[K] | Em
    : K extends 'shadowOffset' | 'textShadowOffset'
      ? EmOffset<NativeStyleObject[K]>
      : K extends 'transform'
        ? EmTransform<NativeStyleObject[K]>
        : NativeStyleObject[K]
}

/**
 * The animation and transition keys of a native style, written as the web writes them (a time as `'1.5s'`,
 * `'300ms'` or a number of milliseconds). They run with the `animated` option of `createStyle` and
 * `configure`; without it they are dropped, with a development warning.
 */
export type NativeMotionStyle = {
  /** The shorthand of the `animation*` keys: `${name} 1.5s ease-in-out infinite`. */
  animation?: string
  /** A name that `keyframes` returned, `none`, or a comma list of them. */
  animationName?: string
  /** How long one cycle takes. */
  animationDuration?: string | number
  /** A named easing, `cubic-bezier(...)` or `steps(...)`. */
  animationTimingFunction?: string
  /** How long before the animation starts. */
  animationDelay?: string | number
  /** A number of cycles, or `infinite`. */
  animationIterationCount?: string | number
  /** `normal`, `reverse`, `alternate` or `alternate-reverse`. */
  animationDirection?: string
  /** `none`, `forwards`, `backwards` or `both`. */
  animationFillMode?: string
  /** `running` or `paused`. */
  animationPlayState?: string
  /** The shorthand of the `transition*` keys: `opacity 200ms ease-out`. */
  transition?: string
  /** The properties that transition, in CSS form or as the platform names them: `background-color` or `backgroundColor`, `all`, `none`. */
  transitionProperty?: string
  /** How long a transition takes. */
  transitionDuration?: string | number
  /** A named easing, `cubic-bezier(...)` or `steps(...)`. */
  transitionTimingFunction?: string
  /** How long before a transition starts. */
  transitionDelay?: string | number
  /** `normal` or `allow-discrete`. */
  transitionBehavior?: string
}

// The mark and the entry are declared in the core, once, so that the shared types of `umber-style` name the
// same symbol; this binding fills the style they are made of.
export type { NativeSheetEntry, NativeSheetMark } from '@umber-style/core/internal'

/** A set of named native styles. */
export type NativeSheetStyles = Record<string, NativeStyleObject>

/** What a style function may return on React Native. */
export type NativeStyleResult = NativeElementStyle | null | undefined | false

/** A native style that is computed from the props and the theme. */
export type NativeStyleFunction<T, P> = (props: P & { theme: T }) => NativeStyleResult

/** A native style object, or a function of the props and the theme; the defaults accept any function. */
export type NativeStyleInput<T = never, P = never> = NativeElementStyle | NativeStyleFunction<T, P>

/**
 * A native sheet given as an object: one style for each name. It is a record of styles with a function
 * left out, so that a function of the theme is not taken for one (the compiler tries the object form first).
 */
export type NativeObjectSheet<K extends string> = Record<K, NativeStyleObject> & { call?: never }

/** What a native sheet is made from: one style for each name, or a function of the theme that returns them. */
export type NativeSheetInput<K extends string, T> =
  | Record<K, NativeStyleObject>
  | ((theme: T) => Record<K, NativeStyleObject>)

// Fills the `native` part of a shared style in every program that loads this binding: the core declares
// the interface empty, so a program without React Native's types keeps any key there.
declare module '@umber-style/core' {
  interface NativeStyleTypes {
    style: NativeStyleObject
    elementStyle: NativeElementStyle
  }
}
