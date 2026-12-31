# asTypes.ts

## What it does

Types only: what a styled component of React Native accepts when a component is given to `as` (#322).
It declares `StyledComponent<C, P>`, which `types.ts` exports for the binding, and `OptionalTheme<P>`, the props
with `theme` optional that `types.ts` adds a second form for (`types.md`, #294). There is no run-time code.

## Why it exists

`as` renders another component, so its props, its handlers and its `ref` are what an author writes. The
form is that of the React binding (`packages/react/src/styledTypes.md`), in a file of its own because
`types.ts` is at the size limit of a source file. The hybrid declarations write the same form again
(`packages/react-hybrid/src/sharedCommon.md`): they load no binding's types but the React one.

## The logic

```mermaid
flowchart TD
  el["element of a styled component"] --> own{"the tag declares a narrower as of its own?"}
  own -->|yes| tag["props of the tag, P, state props, as, style"]
  own -->|no| first{"a component in as, and the props fit CallWithAs?"}
  first -->|yes| target["props of that component, P, state props, style, and the props of the tag that neither names"]
  first -->|no| tag
```

## The data

- `AsProp<Base>` is the tag's own `as`, else `ElementType`, as in the React binding.
- `AsTargetProps<As>` has no tag branch: only a component gets this form, React Native having no tags.
- `CallWithAs<P, Base>`: `{ as, style }`, `P`, the state props, the props of the component in `as`
  and `BaseProps`.

## Decisions

- The other form, the props of the tag, keeps `as?: ElementType` whatever `AsProp` is. A tag name therefore
  type-checks and still throws at run time where `as` replaces the component: refusing it would have
  stopped calls that compile, such as a generic `as={as}` of `C extends ElementType`.
- The props of the tag that the target does not name are in this form (`BaseProps`), unlike on React: JSX
  keeps the first signature also when it lacks an inline handler of the call, whose parameter is then an
  implicit `any`. So props of both can be mixed. A name both have takes the target's type. One that the tag requires is required here too.
- `BaseProps` is a conditional on `As` so that it is not computed where two styled component types are
  compared (the type-cost budget of the hybrid design system).
- Two calls that type-checked before `as` typed the props must go on doing so (#419), and both hang on
  this form, since the compiler checks it too and tries it first. A component that takes the props of a
  styled component is given as its type: the constraint of `As` is every component type
  (`Exclude<ElementType, string>`), and the tag's required props stay required. A literal that a generic
  call gives a prop of the tag keeps its type where `as` is absent, optional or a union: with no component
  inferred, `As` is the constraint, whose `any` props add nothing, so the form has the tag's props. A
  literal for a prop that only the component in `as` declares is widened.
- A component whose props are `any` adds none, so that the handlers of the call keep the tag's types.
- The props of the tag are the last signature, so `ComponentProps` of a styled component is unchanged.
