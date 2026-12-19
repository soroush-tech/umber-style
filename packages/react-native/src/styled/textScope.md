# textScope.ts

## What it does

The text scope: how a styled `Text` on React Native gets the colour and font a styled container names, as
the web's cascade does. It holds the keys of the scope (`TEXT_KEYS`: `color`, `fontFamily`, `fontSize`,
`fontStyle`, `fontWeight`, `fontVariant`, `letterSpacing`, `lineHeight`, `textAlign`, `textTransform`), the
private `TextScopeContext`, and four functions `styled.ts` calls: `extendScope` (the scope below a
component), `withScope` (a reader's list, scope first), `provideScope` (the rendered element inside the
provider) and `followPress` (the function children of a `Pressable`, their result inside the provider).
Nothing here is exported by the package: the scope has no public name.

## Why it exists

A native `Text` inherits from a `Text` above it, never from a `View`. A shared source that writes `color` on a
container and a bare `Text` inside it shows the colour on the web and not on a device. The scope carries the
keys the web inherits through the styled components, so one source gives one result, and `'inherit'` (the web's
word for it) means the same on both.

## The logic

```mermaid
flowchart TD
  made["styled(base)(...styles) is made"] --> p{"base is Text or marked readsTextScope, or a style is a function, or an object style names a text key?"}
  p -->|"no"| plain["not a provider: no context read, children not wrapped"]
  p -->|"yes"| prov["a provider, for the life of the component"]
  prov --> read["each render: use(TextScopeContext) = parent"]
  read --> reader{"base is Text or marked?"}
  reader -->|"yes"| first["list = [parent, ...own styles, style prop]; the empty scope is left out"]
  reader -->|"no"| list["list as before"]
  first --> ext
  list --> ext["extendScope(parent, entries): the carried text keys of the entries over parent"]
  ext --> same{"any key carried?"}
  same -->|"no"| parent2["the parent itself"]
  same -->|"yes"| cache["WeakMap by parent, then Map by the values: the same object for the same values"]
  cache --> fn{"function children of a Pressable that follows the press?"}
  parent2 --> fn
  fn -->|"yes"| follow["followPress: the result of the function, with its pressed, inside TextScopeContext"]
  fn -->|"no"| wrap["provideScope: the rendered element inside TextScopeContext; children untouched"]
```

## The data

A scope is a frozen object of text keys to values. `NO_SCOPE` is the empty one, the context's default, and what
a tree with no provider reads. A value is carried when it is a string (but `'inherit'`), a number or an array
(`fontVariant`); an object (an animated value) is not.

## What it guarantees

- Whether a component provides or reads is decided when it is made, so its tree never changes between renders.
- A component whose object styles name no text key and has no function style renders the same element tree as
  before: no provider, no context read.
- A component never changes the `children` it hands on: a composite below a provider counts, maps and type-checks
  its children as they were written. The provider wraps the element the component renders, so every descendant
  reads the same scope as if the children were inside it, and the component itself reads the scope above (it
  reads before it renders its own provider). The one exception is a function of the press (see below), whose
  result is wrapped, as the scope depends on the `pressed` known only inside it.
- A reader's own styles and `style` prop come after the scope, so they win. `TextInput` and every base but
  `Text` and a marked one read nothing, as form controls do not inherit font on the web.
- A component that wraps `Text` in its own and has the static property `readsTextScope: true` counts as
  `Text` as a base (`readsText` in `styledParts.ts`), including after flattening a styled component made from
  it (the flattened base is what is checked). The marker is read once, when the component is made. There is no
  new export: the property name is the whole API, and the web ignores it.
- Equal values give the same scope object, so a reader under a provider that renders again with the same
  values does not render again (React skips a child whose element and context value did not change).
- A `Pressable` whose children are a function gets the scope of the press it reports; plain children get the
  scope of the render of the component.

## Decisions

- A private context, found by the component by what it is made of, not a `TextScope` component to write: that
  would be a new name and the colour written twice.
- Not decided per render (by looking at the style that came out): the tree would change when a function style
  starts to return a colour, and React would remount what is below.
- The cache is a `WeakMap` by parent, so a scope lives as long as the scope above it, with at most
  `MAX_CHILDREN` scopes kept for one parent: a value that changes on every render (a size that follows a
  gesture) would otherwise grow it for ever. It is emptied when it is full.

## Limits

- A `style` prop of a component that is not a provider (no text key and no function style at its making) is
  not read: its text keys do not reach the children.
- Plain children of a `Pressable` do not follow the press (the component does not render on a press, only the
  platform's `Pressable` does); give a function.
- A text key inside an animated value is not carried.
- A wrapper of `Text` that is not marked does not read the scope; the marker is the component's own word that
  it renders a `Text` and passes `style` to it, which is not checked.
