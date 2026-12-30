# styledTypes.ts

Build: both (types only; it has no runtime code).

## What it does

Declares the types of a styled component and of what makes one: `PropsOf`, `StyledStatics`, `StyleProp`, `SheetStyleProp`, `StyledComponent`, `CreateStyledComponent`, `StyledFactory`, `StyledTags`, `StyledCall`, `Styled`, `CreateStyled`, and the two small shapes `css()` and a sheet use, `CssFunction` and `SheetDefinition`. `types.ts` re-exports all of them.

`CreateStyledComponent` and `CreateStyled` default their theme to `ThemeRefs<Theme>`, what a style function of the default style sees (#11).

The own props of a component (`AdditionalProps`) are a type argument, given by hand or inferred from the annotation of a function style, in the arguments or in a template (#117). `theme` is never one of them: the component's props are `ComponentOwnProps<AdditionalProps>`, `AdditionalProps` without `theme`, also where the type argument names it.

## Why it exists

Part of the split of `types.ts`: these are the types that cost the compiler most, and `scripts/check-type-cost.mjs` guards their cost, so they sit together. They import `themeTypes.ts` and `optionTypes.ts` and nothing above them.

## The logic

```mermaid
flowchart TD
  opts["StyledOptions, FilteringStyledOptions"] --> stCall["StyledCall: with a type guard, only the props it names"]
  theme["Theme, Interpolation"] --> create["CreateStyledComponent: function, inferring template, template with a selector, styles"]
  create --> infer{"a type argument given?"}
  infer -->|yes| own["AdditionalProps as given"]
  infer -->|no| annotated{"an annotated function style, in a template with no selector?"}
  annotated -->|yes| inferred["AdditionalProps inferred from the annotation, through OwnStyleProps"]
  annotated -->|no| none["AdditionalProps is object"]
  own --> omit["ComponentOwnProps: without theme"]
  inferred --> omit
  none --> omit
  omit --> comp["StyledComponent: props of the tag, own props, as, style"]
  comp --> asGiven{"as given, and the tag's own as is not narrower?"}
  asGiven -->|"yes, and the props fit"| target["props of what as names, own props, style"]
  asGiven -->|no| tagProps["props of the tag, own props, as, style"]
  create --> factory["StyledFactory"]
  factory --> tags["StyledTags: one factory for each tag"]
  stCall --> styled["Styled = StyledCall and StyledTags"]
  tags --> styled
  styled --> alias["CreateStyled of Theme"]
```

## Decisions

- The four overloads of `CreateStyledComponent` are in a fixed order (function, template that infers, template with a selector, styles) and `StyledComponent` removes the tag's props that the component's own props name in a form chosen to cost less; the comments in the file give the reasons.
- `OwnStyleProps<P>` is a homomorphic mapped type over `keyof P` so that TypeScript infers `P` from the annotation of a function's parameter by reverse mapping; it makes `theme` `unknown`, so the `theme` of the style is the `T` of `& { theme: T }` alone, and an annotation with the real theme (number tokens) is a type error where the style receives `ThemeRefs`. The first branch of `StyleFunctionProps` (where `P` has no key) keeps `& P`: with `OwnStyleProps` there, a function with no annotation inferred every prop of the tag as the component's own.
- The template has two overloads. The first infers the props from the functions in it and takes no component selector (`InferringTemplateValue`): a styled component is a function too, and its parameter would be inferred as the props of the style. A template with a selector falls to the second, whose props are `NoInfer` and so come from the type argument alone. Rejected: one template overload that infers, which inferred the props of a selector's component.
- With several annotated functions, TypeScript takes the annotation that holds the others (the candidates of a parameter are combined as a common subtype), else the first, and a later function that shares no prop with it is an error (an all-optional type that shares nothing with the source).
- The `createStyled` of `styled/` returns `Styled<NoInfer<ThemeRefs<T>>>`: `Styled<T>` for the real theme is no longer assignable to the references, since `theme` in a function style is checked against `T` alone.
- `mapProps` is checked at the factory, not at the option: `StyledCall` captures the parameter `In` of `mapProps` from its option and threads it through `StyledFactory` into the fifth type parameter of `CreateStyledComponent` (default `unknown`, so a wrapper that names these types is unchanged). Each of the four call signatures has `this: MapPropsFits<ComponentProps & SpecificComponentProps & AdditionalProps, In>` (a private type of this file): `unknown` where the props of the component fit `In`, an object with the message as its key where they do not, so a call fails with a `this` error. It must be `unknown` and not `void`: the tag shorthands call the factory as a method. `In` is `unknown` without `mapProps` and `never` for a pass-through typed `(props: never) => object`; neither is checked. Rejected: putting `MapPropsFits` in the core, where each binding would share it: a type of the core that a binding's declarations name must be exported by every entry that names it (#108), and that would make a helper a public name; each binding (and `react-hybrid-umber`'s `sharedCommon.ts`) keeps its own four lines. Rejected: checking the result in the engine: a literal in an unannotated result widens to `string`, so a check would reject correct code; the result is checked only where the author annotates it.
- `as` takes the props of what it names through a second call signature, `CallWithAs<P>`, ahead of `FunctionComponent<TagProps>` in the intersection (#322): `{ as: As }`, the props of `As` without the keys of `P`, `P` and `style`. Where an element does not fit it (a prop only the tag it was made from takes), the next signature is tried, the props of the tag with `as` of any element type, so nothing that compiled stopped compiling. It is left out where `Base` has an `as` of its own that is narrower than `ElementType`. `FunctionComponent` is last, so `ComponentProps` of a styled component is unchanged. `AsTargetProps<As>` is a conditional so that an element with no `as` does not have the props of every tag computed for it. Measured on the design system of `scripts/check-type-cost.mjs` (165,045 before): this form 169,874; with `ComponentProps<As>` in place of the conditional 321,612; with the tag's props that the target does not name merged in 248,242 to 3,612,663, and a handler typed by both elements. Cost of the second signature: a wrong prop is reported as "No overload matches this call".
- `CallWithAs`, `AsTargetProps`, `TagProps`, `ElementStyle`, `AsProp`, `OwnProps`, `OwnStyleProps`, `ComponentOwnProps`, `StyleFunctionProps`, `InferringTemplateValue` and `ElementProps` stay private: only this file names them.
