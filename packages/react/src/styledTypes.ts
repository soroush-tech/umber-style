import type {
  ComponentProps,
  CSSProperties,
  ElementType,
  FunctionComponent,
  JSX,
  JSXElementConstructor,
  ReactNode,
} from 'react'
import type {
  ComponentSelector,
  CssArgument,
  InterpolationResult,
  SerializedStyles,
  SheetEntry,
  SheetStyles,
  StaticTemplateValue,
  StyleInput,
  StyleTypeOptions,
  TemplateValue,
  ThemedEntry,
  ThemeRefs,
  WebStyleObject,
} from '@umber-style/core'
import type { Interpolation, Theme } from './themeTypes'
import type { FilteringStyledOptions, StyledOptions } from './optionTypes'

/**
 * The check of a styled factory that its component's props `Props` fit the parameter `In` of the `mapProps`
 * option. It is the `this` of the factory's call signatures: `unknown` where they fit (a `this` of any kind
 * is accepted, the tag shorthands call the factory as a method), and an object whose key is the message
 * where they do not, which a call reports as an error. `In` is `unknown` with no `mapProps` and `never`
 * for a `mapProps` typed `(props: never) => object` (a wrapper's pass-through): neither is checked.
 */
type MapPropsFits<Props, In> = [In] extends [never]
  ? unknown
  : [Props] extends [In]
    ? unknown
    : { 'the parameter of mapProps does not take the props of the component': In }

/** The props a styled component takes, which the parameter of its `mapProps` must take: those of the wrapper, of the tag, and its own. */
type TakenProps<ComponentProps, SpecificComponentProps, AdditionalProps> = ComponentProps &
  SpecificComponentProps &
  AdditionalProps

/** The props of a component or a tag, as an element of it takes them. */
export type PropsOf<C extends ElementType> = JSX.LibraryManagedAttributes<C, ComponentProps<C>>

/** What a styled component keeps, so that styling it again flattens into one element. */
export interface StyledStatics {
  /** Every style of the component, the styles of the components it wraps first. */
  _styles: readonly StyleInput[]
  /** The tag or component that is finally rendered. */
  _tag: ElementType
  _shouldForwardProp?: (prop: string) => boolean
  /** The `target` classes of the component and of the components it wraps. */
  _target?: string
  /** The `mapProps` of the component and of the components it wraps, the component's own first. */
  _mapProps?: (props: never) => object
  /** The component as a selector: `.` and a class that every element of it has. Throws when it has none. */
  toString(): string
}

/**
 * What the `style` prop of a styled component takes on the web: sheet entries and plain style
 * objects, in arrays, with falsy values dropped. Nothing is rendered as a style attribute: all of it
 * is merged, in order, into the one class of the element, after its own styles and before
 * `className`. In the browser, a class made with a plain object is removed once no element uses it, so
 * a value that changes often leaves no class behind; each new value still writes a rule. A string is
 * an error. By default it also takes React's `CSSProperties`, what the `style` of a plain element
 * takes, so props spread from `HTMLAttributes` fit; with `isStrict` in `StyleTypeOptions` it does not.
 */
export type StyleProp =
  | SheetEntry
  | ThemedEntry
  | WebStyleObject
  | ElementStyle
  | false
  | null
  | undefined
  | readonly StyleProp[]

/**
 * What a `style` prop that takes sheet entries only takes: an entry (of `StyleSheet.create`, or a `css()`
 * value), a handle of a sheet made from a function of the theme (`sheet.card`), `false`, `null`,
 * `undefined`, and lists of them, nested. A plain style object and a string are type errors. It is a
 * part of `StyleProp`, so such a prop is given to the `style` of a styled component as it is.
 */
export type SheetStyleProp =
  | SheetEntry
  | ThemedEntry
  | false
  | null
  | undefined
  | readonly SheetStyleProp[]

/**
 * React's `CSSProperties` by default: an interface, which has no index signature and so is not a
 * `WebStyleObject` by itself. Nothing with the strict style types.
 */
type ElementStyle = StyleTypeOptions extends { isStrict: true } ? never : CSSProperties

/**
 * The `as` of a styled component whose tag takes the props `Base`: the type of the tag's own `as` when it
 * has one (a component that is not made by `styled` is given `as` as a prop, unless `shouldForwardProp`
 * keeps it off), else any element type.
 */
type AsProp<Base> = Base extends { as?: infer As }
  ? unknown extends As
    ? ElementType
    : As
  : ElementType

/**
 * The component's own props `P` without a `style` of theirs (props that extend `HTMLAttributes` have
 * one): the `style` of a styled component is `StyleProp`. Kept, `style` would be the intersection of
 * the two, a union of intersections that every element of the component is compared with.
 */
type OwnProps<P extends object> = 'style' extends keyof P ? Omit<P, 'style'> : P

// The props of the tag without those of the component's own props `P` are `Omit<Base, keyof P>` below
// (and `Omit<Base, keyof P | 'as' | 'style'>` for the element), written in a form that costs the compiler
// less. `Omit` filters every key of `Base` (the props of a tag are hundreds of keys) against `keyof P`,
// once for each `P`. Where `P` names no key of `Base`, the result keeps every key of `Base`, so it is the
// one type `Pick<Base, keyof Base>` (or `Omit<Base, 'as' | 'style'>`), made once for each `Base`; only
// where they share a key is `Omit` itself computed. The tests, in this order: `P` has no key; `P` has a
// key that is not a literal (an index or a pattern signature, whose matches `Omit` removes; only then
// does an empty object fit `Record<keyof P, unknown>`), so `Omit`; no key of `P` is a key of `Base`. The last is written `[keyof P] extends [Exclude<...>]`, so it is not
// decided while `P` is still a type parameter, where it would compute an `Omit` of that parameter for
// nothing. They are written in place, not as an alias of their own: the compiler did more work with one.

/**
 * The props of what is given to `as`: of a tag, those of its element; of a component, the ones it
 * declares. Written as a conditional, not as `ComponentProps<As>`, so it is not computed for an element
 * that gives no `as`: the compiler then checked the props of every tag there.
 */
type AsTargetProps<As> = As extends keyof JSX.IntrinsicElements
  ? JSX.IntrinsicElements[As]
  : As extends JSXElementConstructor<infer Props>
    ? Props
    : object

/**
 * The call of a styled component with `as`: the props of what `as` names, the component's own `P` over
 * them, `style`, and, all optional, the props of the tag `Base` that neither names. Those are there for
 * an inline handler: JSX keeps the first form that takes a call, also one that does not name the handler,
 * whose parameter would then have no type. Where the props do not fit this form, the next one is tried:
 * the props of the tag.
 *
 * The props of `Base` are left out where `As` is the constraint: no `as` was inferred, or one that names
 * no one element, and the two styled component types that are compared do not compute them, which costs
 * the checker much. They are optional, so an `as` typed `ElementType` asks for no more than without them.
 */
type CallWithAs<P extends object, Base extends object> = <As extends ElementType>(
  props: { as: As; style?: StyleProp } & OwnProps<P> &
    Omit<AsTargetProps<As>, keyof P | 'as' | 'style'> &
    ([ElementType] extends [As]
      ? object
      : Partial<Omit<Base, keyof P | keyof AsTargetProps<As> | 'as' | 'style'>>)
) => ReactNode

/** The props that a styled component takes with the props of its tag. */
type TagProps<P extends object, Base extends object> = ([keyof P] extends [never]
  ? Omit<Base, 'as' | 'style'>
  : [Record<never, never>] extends [Record<keyof P, unknown>]
    ? Omit<Base, keyof P | 'as' | 'style'>
    : [keyof P] extends [Exclude<keyof P, keyof Base>]
      ? Omit<Base, 'as' | 'style'>
      : Omit<Base, keyof P | 'as' | 'style'>) &
  OwnProps<P> & { as?: AsProp<Base>; style?: StyleProp }

/**
 * A component made by `styled`: it takes the props of the tag (`Base`: all of them, unless a
 * `shouldForwardProp` type guard named some), its own props `P`, `as` and `style`. With `as`, it also
 * takes the props of the tag or component given, unless `Base` has an `as` of its own. As text it is a
 * selector: `.` and a class that every element of it has (its `target`, else its class when none of its
 * styles is a function).
 */
export type StyledComponent<
  C extends ElementType,
  P extends object,
  Base extends object = ComponentProps<C>,
> = (ElementType extends AsProp<Base>
  ? // The first form, for no `as`. A call in a prop is typed by the first form that is tried and keeps
    // that type for the others, so a literal of a generic call is not widened only where that form has
    // the prop's type.
    FunctionComponent<TagProps<P, Base> & { as?: undefined }> & CallWithAs<P, Base>
  : unknown) &
  // Last, so `ComponentProps` of a styled component reads the props of its tag.
  FunctionComponent<TagProps<P, Base>> &
  StyledStatics

/**
 * The component's own props `P` as a function style reads them: `theme` is `unknown`, so it is the theme
 * of the style (what `& { theme: T }` gives) and an annotation of it is checked against that. A mapped type
 * over `keyof P`, so the compiler infers `P` from the annotation of the function's parameter.
 */
type OwnStyleProps<P> = { [K in keyof P]: K extends 'theme' ? unknown : P[K] }

/**
 * The props of a styled component of its own: `P` without `theme`, which an annotated function style names
 * and the component never takes (it reads the theme of its provider).
 */
type ComponentOwnProps<P extends object> = 'theme' extends keyof P ? Omit<P, 'theme'> : P

/**
 * The props that a function style reads: the props of the tag `Base`, with the component's own `P` over
 * them. The first branch, where `P` has no key, keeps `P` as it is: with `OwnStyleProps` there, a function
 * whose parameter is not annotated would infer every prop of the tag as the component's own.
 */
type StyleFunctionProps<Base extends object, P extends object> = [keyof P] extends [never]
  ? Pick<Base, keyof Base> & P
  : [Record<never, never>] extends [Record<keyof P, unknown>]
    ? Omit<Base, keyof P> & OwnStyleProps<P>
    : [keyof P] extends [Exclude<keyof P, keyof Base>]
      ? Pick<Base, keyof Base> & OwnStyleProps<P>
      : Omit<Base, keyof P> & OwnStyleProps<P>

/**
 * What a template of the first template form takes between its strings: what `TemplateValue` takes, but no
 * styled component (a component selector). A styled component is a function too, and the props of its
 * parameter would be inferred as the props of the style; a template with one goes to the second form.
 */
type InferringTemplateValue<Props, T> =
  | Exclude<StaticTemplateValue, ComponentSelector | readonly unknown[]>
  | ((props: Props & { theme: T }) => TemplateValue<Props, T>)
  | readonly InferringTemplateValue<Props, T>[]

/** The props that the element of a styled component takes: those of the component, of the tag, and the ones only the element takes. */
type ElementProps<
  ComponentProps extends object,
  SpecificComponentProps extends object,
  JSXProps extends object,
> = ComponentProps & SpecificComponentProps & JSXProps

/**
 * What `styled(tag, options)` returns, in the form that a wrapper of `styled` names it: the props of the
 * component are `ComponentProps` and `SpecificComponentProps` (a wrapper puts its own in the first, and the
 * props of the tag in the second), and `JSXProps` are props that only the element takes (`ref`). It takes
 * the styles and makes the component, or is used as a tag, whose template is one style. The props of the
 * component's own are a type argument, `AdditionalProps`, given by hand or inferred from the annotation of
 * a function style (in the arguments, or in a template with no styled component in it), `theme` left out:
 * the component never takes `theme`. A function style reads all of them, the component's own over the
 * others, and `theme`, the theme `T`, which an annotation of `theme` must accept.
 */
export interface CreateStyledComponent<
  ComponentProps extends object,
  SpecificComponentProps extends object = object,
  JSXProps extends object = object,
  T = ThemeRefs<Theme>,
  In = unknown,
> {
  // Four forms, in this order. A function first: a function style whose parameters are annotated is
  // typed by the first form that sees it, and keeps its literal values only against a style. The
  // template, twice: first with its own props inferred from its functions, then, for a template with a
  // styled component in it (a selector, not a style), with the props given or none. Then the styles,
  // last, so that a mistake in a style object is reported against a style.
  <AdditionalProps extends object = object>(
    this: MapPropsFits<TakenProps<ComponentProps, SpecificComponentProps, AdditionalProps>, In>,
    style: (
      props: StyleFunctionProps<ComponentProps & SpecificComponentProps, AdditionalProps> & {
        theme: T
      }
    ) => InterpolationResult,
    ...styles: Interpolation<
      StyleFunctionProps<ComponentProps & SpecificComponentProps, AdditionalProps>,
      T
    >[]
  ): StyledComponent<
    ElementType,
    ComponentOwnProps<AdditionalProps>,
    ElementProps<ComponentProps, SpecificComponentProps, JSXProps>
  >
  <AdditionalProps extends object = object>(
    this: MapPropsFits<TakenProps<ComponentProps, SpecificComponentProps, AdditionalProps>, In>,
    template: TemplateStringsArray,
    ...values: InferringTemplateValue<
      StyleFunctionProps<ComponentProps & SpecificComponentProps, AdditionalProps>,
      T
    >[]
  ): StyledComponent<
    ElementType,
    ComponentOwnProps<AdditionalProps>,
    ElementProps<ComponentProps, SpecificComponentProps, JSXProps>
  >
  // The props are not inferred from the values: a styled component among them is a function whose
  // parameter is not a style's.
  <AdditionalProps extends object = object>(
    this: MapPropsFits<TakenProps<ComponentProps, SpecificComponentProps, AdditionalProps>, In>,
    template: TemplateStringsArray,
    ...values: TemplateValue<
      NoInfer<StyleFunctionProps<ComponentProps & SpecificComponentProps, AdditionalProps>>,
      T
    >[]
  ): StyledComponent<
    ElementType,
    ComponentOwnProps<AdditionalProps>,
    ElementProps<ComponentProps, SpecificComponentProps, JSXProps>
  >
  <AdditionalProps extends object = object>(
    this: MapPropsFits<TakenProps<ComponentProps, SpecificComponentProps, AdditionalProps>, In>,
    ...styles: Interpolation<
      StyleFunctionProps<ComponentProps & SpecificComponentProps, AdditionalProps>,
      T
    >[]
  ): StyledComponent<
    ElementType,
    ComponentOwnProps<AdditionalProps>,
    ElementProps<ComponentProps, SpecificComponentProps, JSXProps>
  >
}

/**
 * What `styled(tag, options)` returns for the theme `T` and the tag `C`, whose props the component takes
 * (`Base`: all of them, unless a `shouldForwardProp` type guard named some): `CreateStyledComponent` with
 * the props of the tag.
 */
export type StyledFactory<
  T,
  C extends ElementType,
  Base extends object = ComponentProps<C>,
  In = unknown,
> = CreateStyledComponent<object, Base, object, T, In>

/** The shorthand of each HTML and SVG tag: `styled.div(...styles)` is `styled('div')(...styles)`. */
export type StyledTags<T> = {
  readonly [K in keyof JSX.IntrinsicElements]: StyledFactory<T, K>
}

/** `styled(tag, options)`: with a `shouldForwardProp` type guard, the component takes only the props of `tag` that it names. */
export interface StyledCall<T> {
  <C extends ElementType, Forwarded extends keyof ComponentProps<C> & string, In = unknown>(
    tag: C,
    options: FilteringStyledOptions<ComponentProps<C>, Forwarded, In> & {
      shouldForwardProp: (prop: string) => prop is Forwarded
    }
  ): StyledFactory<T, C, Pick<ComponentProps<C>, Forwarded>, In>
  <C extends ElementType, In = unknown>(
    tag: C,
    options?: StyledOptions<unknown, In>
  ): StyledFactory<T, C, ComponentProps<C>, In>
}

/** `styled` of a theme `T`: a call with a tag and options, and the shorthand of each tag. */
export type Styled<T> = StyledCall<T> & StyledTags<T>

/** The type of `styled` itself, with the tag shorthands: `Styled` of this binding's `Theme` unless another is given. */
export type CreateStyled<T = ThemeRefs<Theme>> = Styled<T>

/** `css()`: one style made once and passed around, from styles or from a tagged template. */
export interface CssFunction {
  // The styles last, so that a mistake in a style object is reported against a style.
  (template: TemplateStringsArray, ...values: StaticTemplateValue[]): SerializedStyles
  (...styles: CssArgument[]): SerializedStyles
}

/** A set of named styles; `E` is what one of them becomes: a class name on the web, a style object on React Native. */
export interface SheetDefinition<S extends SheetStyles, E> {
  /** Never set at run time: it only carries the types. */
  readonly entries?: { [K in keyof S]: E }
}
