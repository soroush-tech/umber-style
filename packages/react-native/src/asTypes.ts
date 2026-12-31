// The type of a styled component, and what it accepts with a component in `as`. Types only.
import type { StateProps } from '@umber-style/core/internal'
import type {
  ComponentProps,
  ElementType,
  FunctionComponent,
  JSXElementConstructor,
  ReactNode,
} from 'react'
import type { StyleProp } from './types'

/**
 * The `as` that the component whose props are `Base` declares itself, else `ElementType`: it has none, or
 * one of any element type, as a styled component has.
 */
type AsProp<Base> = Base extends { as?: infer As }
  ? unknown extends As
    ? ElementType
    : As
  : ElementType

/**
 * The props of the component that is given to `as`. Written as a conditional, not as `ComponentProps<As>`,
 * so it is not computed for an element that gives no `as`. A component whose props are `any` adds none:
 * with them, an inline handler of the call would have no type.
 */
type AsTargetProps<As> =
  As extends JSXElementConstructor<infer Props> ? (0 extends 1 & Props ? object : Props) : object

/**
 * The props of `Base` that neither the component in `as` nor `P` names, required where `Base` requires
 * them: a component that takes the props of the styled component is assignable to its type only where this
 * form asks for no less. A conditional on `As`, so they are not computed where two styled component types
 * are compared, which costs the type checker much.
 */
type BaseProps<Base, P, As> =
  As extends JSXElementConstructor<never>
    ? Omit<Base, keyof P | keyof AsTargetProps<As> | 'as' | 'style'>
    : object

/**
 * The call of a styled component with a component in `as`: the props of that component, the component's
 * own `P` over them, the state props, `style`, and the props of `Base`, the component it was made from,
 * that neither names. Those are there for an inline handler: JSX keeps the first form that takes a call,
 * also one that does not name the handler, whose parameter would then have no type. Where the props do not
 * fit this form, the next one is tried: the props of `Base`. React Native has no tags, so a tag name gets
 * no form of its own.
 *
 * The constraint of `As` is every component type of `ElementType`. A narrower one, such as
 * `JSXElementConstructor<never>`, refuses a component that takes the props of the styled component where
 * its type is expected. And where no component is inferred, `As` is the constraint, whose props are `any`:
 * the form then has the props of `Base`, which give a literal of a generic call in the call its type.
 */
type CallWithAs<P extends object, Base> = <As extends Exclude<ElementType, string>>(
  props: { as: As; style?: StyleProp } & P &
    StateProps &
    Omit<AsTargetProps<As>, keyof P | 'as' | 'style'> &
    BaseProps<Base, P, As>
) => ReactNode

/**
 * A component made by `styled`: it takes the props of the tag, its own props `P`, the state props, `as`
 * and `style`. With a component in `as`, it also takes the props of that component, unless the tag
 * declares an `as` of its own that is narrower than `ElementType`.
 */
export type StyledComponent<C extends ElementType, P extends object> = (ElementType extends AsProp<
  ComponentProps<C>
>
  ? CallWithAs<P, ComponentProps<C>>
  : unknown) &
  // Last, so `ComponentProps` of a styled component reads the props of its tag.
  FunctionComponent<
    Omit<ComponentProps<C>, keyof P | 'as' | 'style'> &
      P &
      StateProps & { as?: ElementType; style?: StyleProp }
  >

/**
 * The props `P` with their `theme` optional, for the second form that `styled` adds where `P` names a
 * `theme`. Each member of a union of props is taken alone, so the union stays one.
 */
export type OptionalTheme<P> = P extends unknown ? Omit<P, 'theme'> & { theme?: unknown } : never
