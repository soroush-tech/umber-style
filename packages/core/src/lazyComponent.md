# lazyComponent.ts

## What it does

The stand-ins that let a module define a component or a sheet before the engine exists:
`createLazyFunction` (a function that makes the real one on its first call), `defineLazyStatics` (getters
that read the real one), `createLazyStyled` (a styled component of a binding: both, and a `toString`), and
`createDeferredThemedSheet` (a sheet made from a function of the theme, with its handles, before its engine).

## Why it exists

`styled(...)(...)` at the top of a module used to call the engine, which locked its options before the
app's theme module could run: a Next.js (Turbopack) or Vike build that loads the component modules first
failed with `configure must be called before the default style is used`. A definition now only records,
and the default style binds at the first render, theme read or `getEngine()`. React (both builds), Vue
(`createLazyStyled`) and React Native (`createLazyFunction`) share these, so the three behave alike.

## The logic

```mermaid
flowchart TD
  def["createLazyFunction(make, readVersion, length)"] --> stand["standIn(...args) = read()(...args)"]
  stand --> read["read(): make when never made, or when readVersion() changed"]
  styled["createLazyStyled(make, target, readVersion, length)"] --> def
  styled --> statics["defineLazyStatics: _styles, _tag, _shouldForwardProp, _target as getters of read()"]
  styled --> ts{"target?"}
  ts -->|yes| sel["toString = the selector of the target, no engine"]
  ts -->|no| str["toString = String(read())"]
  sheet["createDeferredThemedSheet(make, members, createOptions)"] --> members["members call make() once, then the real member"]
  members --> handles["createThemedSheet over the stand-in: sheet.card is a handle at once"]
```

## The data

A `LazyFunction` is `{ standIn, read }`. The stand-in has the `length` it was asked for: Vue gives a
functional component its context only when it declares two parameters. `readVersion` is a counter that a
default style raises when it binds again (development): the real function is made again for the new engine.

## What it guarantees

- Nothing is made until the stand-in is called, a static is read, or `read` is.
- The statics are enumerable getters, which `withTheme` and `withStyle` copy as descriptors without reading.
- A handle of a deferred sheet makes nothing when read; it resolves through the stand-in, which makes the
  real sheet on the first `resolve` (or `prepare`).

## Decisions

- A stand-in function, not a wrapper element: the real component's hooks run in the stand-in's render, and
  the tree has no extra level.
- A component selector with no `target` makes the real component: its class name is what the selector is,
  and it depends on the engine's prefix and styles. Documented as a limit; a `target` avoids it.

## Limits

- Reading a static, or a selector with no `target`, at module level binds the default style.
