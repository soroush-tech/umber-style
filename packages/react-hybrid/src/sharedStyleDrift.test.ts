// The shared style types of the core are declared, not derived from React Native's types. This compares them
// with what the installed React Native gives, in every program that `pnpm typecheck` compiles (the default
// one, the one with the `react-native` condition and the strict one): it fails when the platform and the
// declaration drift apart.
import type {
  SharedAutoLengthKey,
  SharedKey,
  SharedLengthKey,
  SharedProperties,
  SharedStyleObject,
  SharedStyleValue,
  StyleTypeOptions,
  WebProperties,
} from '@umber-style/core'
import type { NativeElementStyle, NativeStyleObject } from '@umber-style/react-native'
import { expectTypeOf } from 'vitest'

/** The keys that both styles have, as the shared style used to derive them. */
type DerivedKey = keyof WebProperties & keyof NativeStyleObject

/** The shared style as it was derived from the platform's types. */
type DerivedProperties = {
  [K in DerivedKey]?: (WebProperties[K] & NativeStyleObject[K]) | SharedStyleValue
}

/** The keys whose declared value is not assignable to the derived value: the declaration takes what the platform does not. */
type TooWideKey = {
  [K in DerivedKey]: [SharedProperties[K]] extends [DerivedProperties[K]] ? never : K
}[DerivedKey]

/** The keys whose derived value is not assignable to the declared value: the declaration leaves out a form of the platform. */
type TooNarrowKey = {
  [K in DerivedKey]: [DerivedProperties[K]] extends [SharedProperties[K]] ? never : K
}[DerivedKey]

/**
 * The keys where the declaration leaves a form of the platform out, on purpose: a color that is the
 * platform's own object, and a list of objects (a gradient, a shadow, a filter, a transform), neither of
 * which a web value can also be.
 */
type LeftOutKey =
  | 'backgroundColor'
  | 'backgroundImage'
  | 'backgroundPosition'
  | 'backgroundRepeat'
  | 'backgroundSize'
  | 'borderBlockColor'
  | 'borderBlockEndColor'
  | 'borderBlockStartColor'
  | 'borderBottomColor'
  | 'borderColor'
  | 'borderLeftColor'
  | 'borderRightColor'
  | 'borderTopColor'
  | 'boxShadow'
  | 'color'
  | 'filter'
  | 'outlineColor'
  | 'textDecorationColor'
  | 'transform'

/** The keys that the platform types as a number or text, and that take a number besides a length. */
type NotALengthKey =
  | 'animationDelay'
  | 'animationDuration'
  | 'animationIterationCount'
  | 'aspectRatio'
  | 'transitionDelay'
  | 'transitionDuration'

type PlatformValue<K extends DerivedKey> = NonNullable<NativeStyleObject[K]>

/** The shared keys that the platform takes a number and some text for, a color apart. */
type NumberOrTextKey = {
  [K in DerivedKey]: number extends PlatformValue<K>
    ? [Extract<PlatformValue<K>, symbol>] extends [never]
      ? [Extract<PlatformValue<K>, string>] extends [never]
        ? never
        : K
      : never
    : never
}[DerivedKey]

/** Whether the program switched the strict style types on: a length key is narrowed then, on purpose. */
type NarrowedKey = StyleTypeOptions extends { isStrict: true }
  ? SharedLengthKey | SharedAutoLengthKey | 'lineHeight'
  : never

describe('the declared shared style types', () => {
  it('have the keys that the web style and the native style both have', () => {
    expectTypeOf<SharedKey>().toEqualTypeOf<DerivedKey>()
    expectTypeOf<keyof SharedProperties>().toEqualTypeOf<DerivedKey>()
  })

  it('take, for each key, only values that the web style and the native style both take, but a number fontWeight, a lineHeight with a unit and an em', () => {
    // A number weight is added on purpose (#202): the binding rounds it to a weight the platform has.
    // A lineHeight from px() or rem() is added on purpose (#215): both platforms draw it the same.
    // An em() value is added on fontSize and letterSpacing (#282): the web takes it, a React Native styled component reads it against the font size (#283).
    expectTypeOf<TooWideKey>().toEqualTypeOf<
      'fontWeight' | 'lineHeight' | 'fontSize' | 'letterSpacing'
    >()
  })

  it('name as length keys the keys that the platform takes a number and some text for', () => {
    expectTypeOf<SharedLengthKey | SharedAutoLengthKey>().toEqualTypeOf<
      Exclude<NumberOrTextKey, NotALengthKey>
    >()
    expectTypeOf<SharedLengthKey & SharedAutoLengthKey>().toEqualTypeOf<never>()
  })

  it('take the native style of the React Native binding in the native part', () => {
    // The native part is what a styled component of the binding takes (the platform's style, with an em where it
    // is a length, #283), with the state and scheme blocks added, so it is checked both ways.
    type NativePart = Exclude<SharedStyleObject['native'], false | null | undefined>
    expectTypeOf<NativePart>().toExtend<NativeElementStyle>()
    expectTypeOf<NativeElementStyle>().toExtend<NativePart>()
  })

  it('leave out no form of the platform but the listed ones, and the lengths and lineHeight with isStrict', () => {
    expectTypeOf<TooNarrowKey>().toEqualTypeOf<LeftOutKey | NarrowedKey>()
  })
})
