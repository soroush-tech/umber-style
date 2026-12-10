import type { WebProperties, WebStyleObject } from './webStyle'

/**
 * What the `native` part of a shared style takes, and what `@umber-style/react-native` fills: it merges
 * `{ style: NativeStyleObject }` into this interface, so a program that loads the binding checks the
 * `native` part against the platform's styles. Without it nothing is merged and the `native` part takes
 * any key. The optional member below only keeps it from being empty.
 *
 * ```ts
 * declare module '@umber-style/core' {
 *   interface NativeStyleTypes {
 *     style: MyNativeStyle
 *   }
 * }
 * ```
 */
export interface NativeStyleTypes {
  readonly _native?: never
}

/** The `native` part of a shared style: the merged native style, else an object with any keys. */
type NativeStyle = NativeStyleTypes extends { style: infer S }
  ? S
  : { readonly [key: string]: unknown }

/** A percentage: `'50%'`. */
export type SharedPercent = `${number}%`

/**
 * A value of `useStyleValue` in shared code: the value a style reads, given straight as a property value
 * (`{ left }`), and `get()` to read what it holds outside a render, the number or the percentage as text
 * that it was made from. It is the one shape that the web binding and the React Native binding both
 * have; what each adds (`.value`, `${left}`, the helpers, animations) is for the entry of that platform.
 */
export interface SharedStyleValue<V extends number | SharedPercent = number | SharedPercent> {
  /** What the value holds now: a number, or a percentage as text when the first value was one. */
  get(): V
}

/**
 * The keys that a web style and a React Native style both have: the keys of a shared style at its top
 * level. Written out, not derived from React Native's types, so that a program without
 * `react-native` knows them; a test in `umber-style` compares the list with the platform's styles.
 */
export type SharedKey =
  | 'alignContent'
  | 'alignItems'
  | 'alignSelf'
  | 'animation'
  | 'animationDelay'
  | 'animationDirection'
  | 'animationDuration'
  | 'animationFillMode'
  | 'animationIterationCount'
  | 'animationName'
  | 'animationPlayState'
  | 'animationTimingFunction'
  | 'aspectRatio'
  | 'backfaceVisibility'
  | 'backgroundColor'
  | 'backgroundImage'
  | 'backgroundPosition'
  | 'backgroundRepeat'
  | 'backgroundSize'
  | 'borderBlockColor'
  | 'borderBlockEndColor'
  | 'borderBlockStartColor'
  | 'borderBottomColor'
  | 'borderBottomLeftRadius'
  | 'borderBottomRightRadius'
  | 'borderBottomWidth'
  | 'borderColor'
  | 'borderEndEndRadius'
  | 'borderEndStartRadius'
  | 'borderLeftColor'
  | 'borderLeftWidth'
  | 'borderRadius'
  | 'borderRightColor'
  | 'borderRightWidth'
  | 'borderStartEndRadius'
  | 'borderStartStartRadius'
  | 'borderStyle'
  | 'borderTopColor'
  | 'borderTopLeftRadius'
  | 'borderTopRightRadius'
  | 'borderTopWidth'
  | 'borderWidth'
  | 'bottom'
  | 'boxShadow'
  | 'boxSizing'
  | 'color'
  | 'columnGap'
  | 'cursor'
  | 'direction'
  | 'display'
  | 'filter'
  | 'flex'
  | 'flexBasis'
  | 'flexDirection'
  | 'flexGrow'
  | 'flexShrink'
  | 'flexWrap'
  | 'fontFamily'
  | 'fontSize'
  | 'fontStyle'
  | 'fontVariant'
  | 'fontVariationSettings'
  | 'fontWeight'
  | 'gap'
  | 'height'
  | 'inset'
  | 'insetBlock'
  | 'insetBlockEnd'
  | 'insetBlockStart'
  | 'insetInline'
  | 'insetInlineEnd'
  | 'insetInlineStart'
  | 'isolation'
  | 'justifyContent'
  | 'left'
  | 'letterSpacing'
  | 'lineHeight'
  | 'margin'
  | 'marginBlock'
  | 'marginBlockEnd'
  | 'marginBlockStart'
  | 'marginBottom'
  | 'marginInline'
  | 'marginInlineEnd'
  | 'marginInlineStart'
  | 'marginLeft'
  | 'marginRight'
  | 'marginTop'
  | 'maxHeight'
  | 'maxWidth'
  | 'minHeight'
  | 'minWidth'
  | 'mixBlendMode'
  | 'objectFit'
  | 'opacity'
  | 'outlineColor'
  | 'outlineOffset'
  | 'outlineStyle'
  | 'outlineWidth'
  | 'overflow'
  | 'padding'
  | 'paddingBlock'
  | 'paddingBlockEnd'
  | 'paddingBlockStart'
  | 'paddingBottom'
  | 'paddingInline'
  | 'paddingInlineEnd'
  | 'paddingInlineStart'
  | 'paddingLeft'
  | 'paddingRight'
  | 'paddingTop'
  | 'pointerEvents'
  | 'position'
  | 'right'
  | 'rowGap'
  | 'textAlign'
  | 'textDecorationColor'
  | 'textDecorationLine'
  | 'textDecorationStyle'
  | 'textTransform'
  | 'top'
  | 'transform'
  | 'transformOrigin'
  | 'transition'
  | 'transitionBehavior'
  | 'transitionDelay'
  | 'transitionDuration'
  | 'transitionProperty'
  | 'transitionTimingFunction'
  | 'userSelect'
  | 'verticalAlign'
  | 'width'
  | 'zIndex'

/** A length of the platform: a number, text (a percentage, `auto`) or nothing. */
type NativeDimension = number | string | null

/** A color of the platform: text, a number or nothing. A platform color object is the platform's own. */
type NativeColor = string | number | null

type NativeLineStyle = 'solid' | 'dotted' | 'dashed'

type NativeAlign = 'flex-start' | 'flex-end' | 'center' | 'stretch'

type NativeSpace = 'space-between' | 'space-around' | 'space-evenly'

type NativeFontWeight =
  | 'normal'
  | 'bold'
  | '100'
  | '200'
  | '300'
  | '400'
  | '500'
  | '600'
  | '700'
  | '800'
  | '900'
  | 100
  | 200
  | 300
  | 400
  | 500
  | 600
  | 700
  | 800
  | 900
  | 'ultralight'
  | 'thin'
  | 'light'
  | 'medium'
  | 'regular'
  | 'semibold'
  | 'condensedBold'
  | 'condensed'
  | 'heavy'
  | 'black'

type NativeFontVariant =
  | 'small-caps'
  | 'oldstyle-nums'
  | 'lining-nums'
  | 'tabular-nums'
  | 'common-ligatures'
  | 'no-common-ligatures'
  | 'discretionary-ligatures'
  | 'no-discretionary-ligatures'
  | 'historical-ligatures'
  | 'no-historical-ligatures'
  | 'contextual'
  | 'no-contextual'
  | 'proportional-nums'
  | 'stylistic-one'
  | 'stylistic-two'
  | 'stylistic-three'
  | 'stylistic-four'
  | 'stylistic-five'
  | 'stylistic-six'
  | 'stylistic-seven'
  | 'stylistic-eight'
  | 'stylistic-nine'
  | 'stylistic-ten'
  | 'stylistic-eleven'
  | 'stylistic-twelve'
  | 'stylistic-thirteen'
  | 'stylistic-fourteen'
  | 'stylistic-fifteen'
  | 'stylistic-sixteen'
  | 'stylistic-seventeen'
  | 'stylistic-eighteen'
  | 'stylistic-nineteen'
  | 'stylistic-twenty'

type NativeBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity'
  | 'plus-lighter'

/**
 * What React Native takes for each shared key, declared: the part of each value that a web value is
 * narrowed to. A key whose value is a closed set of keywords has them, a key that is a number only on the
 * platform is `number`, and the rest are text or a number. Where the platform also takes a list of objects
 * (a gradient, a shadow, a filter, a transform), only the text form is declared: the web side of such a key
 * has no object, so the object form of the platform could not pass both sides. Every value is assignable to
 * the platform's own, which a test in `umber-style` checks against the installed React Native.
 */
type SharedNativeValues = Record<
  | 'bottom'
  | 'height'
  | 'inset'
  | 'insetBlock'
  | 'insetBlockEnd'
  | 'insetBlockStart'
  | 'insetInline'
  | 'insetInlineEnd'
  | 'insetInlineStart'
  | 'left'
  | 'margin'
  | 'marginBlock'
  | 'marginBlockEnd'
  | 'marginBlockStart'
  | 'marginBottom'
  | 'marginInline'
  | 'marginInlineEnd'
  | 'marginInlineStart'
  | 'marginLeft'
  | 'marginRight'
  | 'marginTop'
  | 'maxHeight'
  | 'maxWidth'
  | 'minHeight'
  | 'minWidth'
  | 'padding'
  | 'paddingBlock'
  | 'paddingBlockEnd'
  | 'paddingBlockStart'
  | 'paddingBottom'
  | 'paddingInline'
  | 'paddingInlineEnd'
  | 'paddingInlineStart'
  | 'paddingLeft'
  | 'paddingRight'
  | 'paddingTop'
  | 'right'
  | 'top'
  | 'width',
  NativeDimension
> &
  Record<
    | 'backgroundColor'
    | 'borderBlockColor'
    | 'borderBlockEndColor'
    | 'borderBlockStartColor'
    | 'borderBottomColor'
    | 'borderColor'
    | 'borderLeftColor'
    | 'borderRightColor'
    | 'borderTopColor'
    | 'color'
    | 'outlineColor'
    | 'textDecorationColor',
    NativeColor
  > &
  Record<
    | 'animationDelay'
    | 'animationDuration'
    | 'animationIterationCount'
    | 'aspectRatio'
    | 'borderBottomLeftRadius'
    | 'borderBottomRightRadius'
    | 'borderEndEndRadius'
    | 'borderEndStartRadius'
    | 'borderRadius'
    | 'borderStartEndRadius'
    | 'borderStartStartRadius'
    | 'borderTopLeftRadius'
    | 'borderTopRightRadius'
    | 'columnGap'
    | 'flexBasis'
    | 'gap'
    | 'rowGap'
    | 'transitionDelay'
    | 'transitionDuration',
    string | number
  > &
  Record<
    | 'borderBottomWidth'
    | 'borderLeftWidth'
    | 'borderRightWidth'
    | 'borderTopWidth'
    | 'borderWidth'
    | 'flex'
    | 'flexGrow'
    | 'flexShrink'
    | 'fontSize'
    | 'letterSpacing'
    | 'lineHeight'
    | 'opacity'
    | 'outlineOffset'
    | 'outlineWidth'
    | 'zIndex',
    number
  > &
  Record<
    | 'animation'
    | 'animationDirection'
    | 'animationFillMode'
    | 'animationName'
    | 'animationPlayState'
    | 'animationTimingFunction'
    | 'backgroundImage'
    | 'backgroundPosition'
    | 'backgroundRepeat'
    | 'backgroundSize'
    | 'boxShadow'
    | 'filter'
    | 'fontFamily'
    | 'transform'
    | 'transition'
    | 'transitionBehavior'
    | 'transitionProperty'
    | 'transitionTimingFunction',
    string
  > &
  Record<'borderStyle' | 'outlineStyle', NativeLineStyle> &
  Record<'alignItems', NativeAlign | 'baseline'> &
  Record<'alignSelf', NativeAlign | 'baseline' | 'auto'> &
  Record<'alignContent', NativeAlign | NativeSpace> &
  Record<'justifyContent', Exclude<NativeAlign, 'stretch'> | NativeSpace> &
  Record<'backfaceVisibility', 'visible' | 'hidden'> &
  Record<'boxSizing', 'border-box' | 'content-box'> &
  Record<'cursor', 'auto' | 'pointer'> &
  Record<'direction', 'inherit' | 'ltr' | 'rtl'> &
  Record<'display', 'none' | 'flex' | 'contents'> &
  Record<'flexDirection', 'row' | 'row-reverse' | 'column' | 'column-reverse'> &
  Record<'flexWrap', 'wrap' | 'nowrap' | 'wrap-reverse'> &
  Record<'fontStyle', 'normal' | 'italic'> &
  Record<'fontVariant', string | readonly NativeFontVariant[]> &
  Record<'fontVariationSettings', string | { readonly [axis: string]: number }> &
  Record<'fontWeight', NativeFontWeight> &
  Record<'isolation', 'auto' | 'isolate'> &
  Record<'mixBlendMode', NativeBlendMode> &
  Record<'objectFit', 'cover' | 'contain' | 'fill' | 'scale-down' | 'none'> &
  Record<'overflow', 'visible' | 'hidden' | 'scroll'> &
  Record<'pointerEvents', 'auto' | 'none' | 'box-none' | 'box-only'> &
  Record<'position', 'absolute' | 'relative' | 'static'> &
  Record<'textAlign', 'auto' | 'left' | 'right' | 'center' | 'justify' | 'start' | 'end'> &
  Record<'textDecorationLine', 'none' | 'underline' | 'line-through' | 'underline line-through'> &
  Record<'textDecorationStyle', 'solid' | 'double' | 'dotted' | 'dashed' | 'wavy'> &
  Record<'textTransform', 'none' | 'capitalize' | 'uppercase' | 'lowercase'> &
  Record<'transformOrigin', string | [string | number, string | number, string | number]> &
  Record<'userSelect', 'auto' | 'text' | 'none' | 'contain' | 'all'> &
  Record<'verticalAlign', 'auto' | 'top' | 'bottom' | 'middle'>

/**
 * The part of a style that both platforms understand: the keys that are in both types, each with the
 * values that are valid in both (a number, a percentage and `auto` are; `grid` and `10px` are not), and
 * a value of `useStyleValue`.
 */
export type SharedProperties = {
  [K in SharedKey]?: (WebProperties[K] & SharedNativeValues[K]) | SharedStyleValue
}

/**
 * A style for web and mobile: the keys valid on both, plus two parts for one platform each. On the web
 * `web` is merged over the rest and `native` is dropped; on React Native it is the other way round.
 */
export type SharedStyleObject = SharedProperties & {
  /** Only on the web: nested selectors, at-rules, any CSS property. */
  web?: WebStyleObject | null | false
  /** Only on React Native: any key of the platform's styles. Any key at all until a binding fills `NativeStyleTypes`. */
  native?: NativeStyle | null | false
}

/** What a shared style function may return. */
export type SharedStyleResult = SharedStyleObject | null | undefined | false

/** A shared style that is computed from the props and the theme. */
export type SharedStyleFunction<T, P> = (props: P & { theme: T }) => SharedStyleResult

/** A shared style object, or a function of the props and the theme; the defaults accept any function. */
export type SharedStyleInput<T = never, P = never> = SharedStyleObject | SharedStyleFunction<T, P>

/** A set of named shared styles. */
export type SharedSheetStyles = Record<string, SharedStyleObject>

/** What a shared sheet is made from: one style for each name, or a function of the theme that returns them. */
export type SharedSheetInput<K extends string, T> =
  | Record<K, SharedStyleObject>
  | ((theme: T) => Record<K, SharedStyleObject>)

/** A shared sheet given as an object: one style for each name, with a function left out (the compiler tries the object form first). */
export type SharedObjectSheet<K extends string> = Record<K, SharedStyleObject> & { call?: never }
