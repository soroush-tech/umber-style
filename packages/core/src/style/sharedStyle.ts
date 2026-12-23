import type { SharedAutoLengthKey, SharedKey, SharedLengthKey } from './sharedKey'
import type { SchemeName } from './scope'
import type { StateName } from './state'
import type { StyleTypeOptions, WebNested, WebProperties, WebStyleObject } from './webStyle'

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
 *     // What the `native` part takes, when an element takes more than a sheet does; else `style`.
 *     elementStyle: MyNativeElementStyle
 *     // What `AnimatedDriver` is; else a driver of which nothing is known.
 *     driver: MyAnimatedDriver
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

/** What the `native` part of a shared style takes: the `elementStyle` a binding fills, else its `style`. */
type NativePart = NativeStyleTypes extends { elementStyle: infer E } ? E : NativeStyle

declare const sheetMark: unique symbol

/**
 * The mark that the compiler gives a style the React Native binding registered (an entry of
 * `StyleSheet.create` or of `useStyle`), so that a style prop can tell it from a plain object. It exists for
 * the compiler only: at run time an entry is the platform's registered style, with no mark. It is declared
 * here, once, so that the shared types and the binding name the same symbol.
 */
export interface NativeSheetMark {
  readonly [sheetMark]: true
}

/**
 * An entry of a React Native sheet: the native style and the mark. Like the `native` part of a shared
 * style it is the merged native style, else an object with any keys.
 */
export type NativeSheetEntry = NativeStyle & NativeSheetMark

/**
 * The props that tell a styled component a state that its `state()` keys name, for a component that does
 * not report it itself (a `Pressable` reports `pressed`; hover and focus are kept from the events of a
 * component whose object styles name them). Where the styles name a state, the React Native binding reads
 * these and does not forward them, unless `shouldForwardProp` returns true for the name.
 */
export interface StateProps {
  /** Whether it is pressed now. */
  pressed?: boolean
  /** Whether a pointer is over it now. */
  hovered?: boolean
  /** Whether it has the focus now. */
  focused?: boolean
}

/** The animation driver while no binding fills one: that it is a driver, and nothing of how it works. */
interface OpaqueAnimatedDriver {
  /** Makes the motion of one styling; a binding types its argument and its result. */
  bind(context: never): unknown
}

/**
 * The animation driver that `createStyle(theme, { animated })` and `configure({ animated })` take: the
 * `driver` a binding fills `NativeStyleTypes` with, else an opaque one.
 */
export type AnimatedDriver = NativeStyleTypes extends { driver: infer D } ? D : OpaqueAnimatedDriver

/** A percentage: `'50%'`. */
export type SharedPercent = `${number}%`

/** A length in `rem`: `'14rem'`. A strict shared style takes it; React Native gets the number of pixels (`remBase` of `configure`, else 16). */
export type SharedRem = `${number}rem`

/** Marks the text that `px()` and `ms()` make, so that a hand-written `'10px'` is not taken for it. */
declare const unitBrand: unique symbol

/**
 * A length in `px` as `px()` writes it: `'4px'` on the web, the number 4 on React Native. It is the text
 * `${number}px` with a mark that only `px()` puts on, so a strict shared style takes it and still
 * refuses a `'10px'` written by hand.
 */
export type SharedPx = `${number}px` & { readonly [unitBrand]: 'px' }

/**
 * A length in `px` or `rem` as a shared style function reads it from the theme: the number of points that
 * `px()` and `rem()` give on React Native, marked so that `lineHeight` can tell it from a bare number. It
 * is assignable to `number` wherever a number is taken (#215).
 */
export type SharedLengthNumber = number & { readonly [unitBrand]: 'length' }

/** A length in `em` as `em()` writes it: `'-0.05em'`, the same text on both platforms (React Native reads it against a font size where the element is rendered). Marked like `SharedPx`. */
export type SharedEm = `${number}em` & { readonly [unitBrand]: 'em' }

/** A duration in milliseconds as `ms()` writes it: `'200ms'` on the web, the number 200 on React Native. Marked like `SharedPx`. */
export type SharedMs = `${number}ms` & { readonly [unitBrand]: 'ms' }

/** A duration in seconds as `s()` writes it: `'0.2s'` on the web, the number 200 (milliseconds) on React Native. Marked like `SharedMs`. */
export type SharedS = `${number}s` & { readonly [unitBrand]: 's' }

/** An angle in degrees as `deg()` writes it: `'45deg'` on both platforms, which is what a rotation in a transform takes. Marked like `SharedPx`. */
export type SharedDeg = `${number}deg` & { readonly [unitBrand]: 'deg' }

/** An angle in turns as `turn()` writes it: `'0.25turn'` on the web, the angle in degrees (`'90deg'`) on React Native. Marked like `SharedPx`. */
export type SharedTurn = `${number}turn` & { readonly [unitBrand]: 'turn' }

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

/** What both platforms take for the key `K`. */
type BothValue<K extends SharedKey> = WebProperties[K] & SharedNativeValues[K]

/** The shared length of the key `K` with `isStrict`: a number, a percentage, a length from `px()`, `em()` or in `rem`, `'auto'` where both take it, `null` where the platform does. */
type StrictLength<K extends SharedKey> =
  | number
  | SharedPercent
  | SharedPx
  | SharedRem
  | SharedEm
  | (K extends SharedAutoLengthKey ? 'auto' : never)
  | Extract<SharedNativeValues[K], null>

/**
 * The shared `lineHeight`: a length from `px()`, `em()` or in `rem`, which both platforms read the same. A bare
 * number is a factor on the web and points on React Native, so it is an error with `isStrict`; without it
 * the number stays, as the platform types it (#215).
 */
type SharedLineHeight = StyleTypeOptions extends { isStrict: true }
  ? SharedPx | SharedRem | SharedEm | SharedLengthNumber
  : BothValue<'lineHeight'> | SharedPx | SharedRem | SharedEm

/** The value of the key `K`: the strict length for a length key with `isStrict`, a number added to `fontWeight`, a unit written for `lineHeight`, an `em()` value added to `fontSize` and `letterSpacing`, else what both take. */
type SharedValue<K extends SharedKey> = K extends SharedAutoLengthKey | SharedLengthKey
  ? StyleTypeOptions extends { isStrict: true }
    ? StrictLength<K>
    : BothValue<K>
  : K extends 'fontWeight'
    ? BothValue<K> | number
    : K extends 'lineHeight'
      ? SharedLineHeight
      : K extends 'fontSize' | 'letterSpacing'
        ? BothValue<K> | SharedEm
        : BothValue<K>

/**
 * The part of a style that both platforms understand: the keys that are in both types, each with the
 * values that are valid in both (a number, a percentage and `auto` are; `grid` and `10px` are not), and
 * a value of `useStyleValue`. With `isStrict` a length key takes only a number, a percentage and, where
 * both platforms have it, `'auto'` (`10px` is an error). `fontWeight` takes any number besides what both
 * take, as a theme types its weights.
 */
export type SharedProperties = {
  [K in SharedKey]?: SharedValue<K> | SharedStyleValue
}

/** The key of a state block in a shared style, as `state()` of the hybrid entry gives it: `@state pressed`. */
export type SharedStateKey = `@state ${StateName}`

/** The key of a color scheme block in a shared style, as `whenScheme()` of the hybrid entry gives it: `@scheme dark`. */
export type SharedSchemeKey = `@scheme ${SchemeName}`

/** A block of a shared style: its body, or nothing. */
type Block<S> = S | null | undefined | false

type SharedStateBlocks = { [N in StateName as `@state ${N}`]?: Block<SharedStateStyle> }

type SharedSchemeBlocks = { [S in SchemeName as `@scheme ${S}`]?: Block<SharedStateStyle> }

/**
 * The body of a state or a color scheme block in a shared style (`at(state('pressed'), body)`,
 * `[state('pressed')]: body`): the keys valid on both platforms and state blocks, with no `web` or
 * `native` part.
 */
export type SharedStateStyle = SharedProperties & SharedStateBlocks

/** What a state or a scheme block of the `native` part takes: the platform's style, a shared style or a web style. */
type NativeBlock = NativePart | SharedStateStyle | WebNested

type NativeBlocks = { [N in StateName as `@state ${N}`]?: NativeBlock } & {
  [S in SchemeName as `@scheme ${S}`]?: NativeBlock
}

/**
 * A style for web and mobile: the keys valid on both, the state and color scheme blocks (each a shared
 * style of its own), plus two parts for one platform each. On the web `web` is merged over the rest and
 * `native` is dropped; on React Native it is the other way round.
 */
export type SharedStyleObject = SharedProperties &
  SharedStateBlocks &
  SharedSchemeBlocks & {
    /** Only on the web: nested selectors, at-rules, any CSS property. */
    web?: WebStyleObject | null | false
    /** Only on React Native: any key of the platform's styles. Any key at all until a binding fills `NativeStyleTypes`. */
    native?: (NativePart & NativeBlocks) | null | false
  }

/** What a shared style function may return. */
export type SharedStyleResult = SharedStyleObject | null | undefined | false

/** A shared style that is computed from the props and the theme. */
export type SharedStyleFunction<T, P> = (props: P & { theme: T }) => SharedStyleResult

/** A shared style object, or a function of the props and the theme; the defaults accept any function. */
export type SharedStyleInput<T = never, P = never> = SharedStyleObject | SharedStyleFunction<T, P>

/**
 * The style input of any props: the type of a list that collects styles written for different props. A style object
 * is still checked, and the props of `styled(...)` do not widen.
 */
// oxlint-disable-next-line typescript/no-explicit-any
export type SharedAnyStyleInput<T> = SharedStyleInput<T, any>

/** A set of named shared styles. */
export type SharedSheetStyles = Record<string, SharedStyleObject>

/** What a shared sheet is made from: one style for each name, or a function of the theme that returns them. */
export type SharedSheetInput<K extends string, T> =
  | Record<K, SharedStyleObject>
  | ((theme: T) => Record<K, SharedStyleObject>)

/** A shared sheet given as an object: one style for each name, with a function left out (the compiler tries the object form first). */
export type SharedObjectSheet<K extends string> = Record<K, SharedStyleObject> & { call?: never }
