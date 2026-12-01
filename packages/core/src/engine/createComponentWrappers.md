# createComponentWrappers.ts

Exported by `@umber-style/core/internal` only. The React binding (its client build and its server
components build) and the React Native binding call it from their `createWrappers.ts` (`packages/react/src/style/createWrappers.ts`, `packages/react-native/src/style/createWrappers.ts`), each with React's
`createElement` and the `useTheme` and `useStyle` of one style. It imports nothing: no React, no DOM.

## What it does

`createComponentWrappers({ useTheme, useStyle, createElement })` returns `withTheme` and `withStyle`:

- `withTheme(Component)` is a function component that renders `Component` with every prop it is given and
  `theme` set to `useTheme()`.
- `withStyle(sheet)(Component)` is the same with `styles` set to `useStyle(sheet)`.

The call happens in the render of the wrapper, so the value is exactly what the binding's function gives
in that place: the hook of a client build (the nearest provider, and on React Native the window and the
color scheme it follows), or the plain function of the same name of the server components build.

It also holds the two types of the wrappers that need no type of React: `PropsTaking` (the props of a
component that a wrapper takes) and `WrapperOwnStatics` (the statics the type of a wrapper leaves out).
Each binding builds `WrappedComponent` and `StyleWrapper` on them with React's component types, which the
core cannot import.

## Why it exists

A class component cannot call a hook, and code that moves from a library with `withTheme` keeps the
wrapper. The two wrappers are thin: what they give is the function's result, so there is one rule for the
theme and one for a sheet, and the wrappers cannot drift from them. The logic was a file of each binding,
the same code twice; it is here once, and the only thing of React it needs, `createElement`, is given.

## The logic

```mermaid
flowchart TD
  create["createComponentWrappers({ useTheme, useStyle, createElement })"] --> wt["withTheme(Component)"]
  create --> ws["withStyle(sheet)"]
  ws --> hook["useSheetStyles = () => useStyle(sheet)"]
  hook --> wsc["(Component)"]
  wt --> wrap["wrapComponent(createElement, Component, label, name, useValue)"]
  wsc --> wrap
  wrap --> fn["function Wrapped(props)"]
  wrap --> keys{"each own key of Component"}
  keys -->|in OWN_STATICS| skip["not copied"]
  keys -->|any other, symbols too| copy["defineProperty on Wrapped, same descriptor"]
  wrap --> label["displayName: label(displayName or name or Component)"]
  fn --> render["createElement(Component, props + name: useValue())"]
```

## What it guarantees

- The value is set after the props the wrapper is given: a `theme` or `styles` passed anyway is replaced.
- Every other prop is passed on, `ref` among them: in React 19 `ref` is a prop of a function component, and
  `createElement` gives it to the instance of a class component or to the function component's own `ref`.
- `useStyle` is called with the sheet given to `withStyle`, in each render, never when the wrapper is made.
- The statics of `Component` that are not in `OWN_STATICS` are on the wrapper, with their descriptors:
  static fields and methods, symbols. Those React reads (`defaultProps`, `propTypes`, `contextType`,
  `getDerivedStateFromProps` and the rest), those of a function (`name`, `length`, `prototype`) and those of
  an object made by `memo` or `forwardRef` (`$$typeof`, `type`, `compare`, `render`) are not: the wrapped
  component keeps and reads its own, and a copied `prototype` would make React take the wrapper for a class.
- The display name is `withTheme(Name)` or `withStyle(Name)`, where `Name` is the component's `displayName`,
  else its function name, else `Component`.

`createComponentWrappers.test.ts` checks these with a stand-in `createElement`; the tests of the bindings
(`createWrappers.test.tsx` of each (beside those files), and `packages/react/src/style/createWrappers.ssr.test.tsx` and `packages/react/src/style/createWrappers.server.test.tsx`
of the React binding) check them with React.

## Decisions

- `createElement` is passed in, not imported: the core knows no framework, and the binding has React.
- The hook is called in the body of `Wrapped`, a component, and `withStyle` names its closure
  `useSheetStyles`: the lint of the hooks in a binding sees a hook called where hooks are called.
- No `forwardRef` and no dependency for the statics: React 19 passes `ref` as a prop, which is the peer
  range of the bindings, and the list of statics is the short one above. `styled` hoists none of the
  statics of a component it wraps (it sets its own), so there was no helper to share.
- `WrapperOwnStatics` is the part of `OWN_STATICS` that React's component types declare: the type of the
  wrapper omits those from `C`, the rest are not on a component's type.
- The component is typed `object`: a function, a class and the object of `memo` are all components, and
  the bindings type `withTheme` and `withStyle` with React's types.

## Limits

- An inline arrow component given straight to a wrapper gets no contextual type for its props (`theme`
  does not exist on them): annotate its props, or declare the component first.
- A static that a component gets at run time, after it was wrapped, is not on the wrapper.
