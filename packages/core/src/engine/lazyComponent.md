# lazyComponent.ts

## What it does

The stand-ins that let a module define a component or a sheet before the engine exists:
`createLazyFunction` (a function that makes the real one on its first call), `defineLazyStatics` (getters
that read the real one), `createLazyStyled` (a styled component of a binding: both, its recorded statics, and a `toString`), and
`createDeferredThemedSheet` (a sheet made from a function of the theme, with its handles, before its engine).

## Why it exists

`styled(...)(...)` at the top of a module used to call the engine, which locked its options before the
app's setup could run: a Next.js (Turbopack) or Vike build that loads the component modules first
failed with `configure must be called before the default style is used`. A definition now only records,
and the default style binds at the first render, theme read or `getEngine()`. React (both builds), Vue
(`createLazyStyled`) and React Native (`createLazyFunction`) share these, so the three behave alike.

## The logic

```mermaid
flowchart TD
  def["createLazyFunction(make, readVersion, length)"] --> stand["standIn(...args) = read()(...args)"]
  stand --> read["read(): make when never made, or when readVersion() changed"]
  styled["createLazyStyled(make, definition, readVersion, length)"] --> def
  styled --> definition["_definition: tag, options, args, read by readStyledDefinition"]
  styled --> statics["defineLazyStatics: _styles, _tag, _shouldForwardProp, _target, _mapProps as getters of the definition"]
  statics --> defined["readDefinedStatics(tag, options, args), once: no engine"]
  styled --> ts{"options.target?"}
  ts -->|yes| sel["toString = the selector of the target, no engine"]
  ts -->|no| str["toString = String(read())"]
  sheet["createDeferredThemedSheet(make, members, createOptions)"] --> members["members call make() once, then the real member"]
  members --> handles["createThemedSheet over the stand-in: sheet.card is a handle at once"]
```

## The data

A `StyledDefinition` is what `styled(tag, options)(...args)` was given: `{ tag, options, args }`. The five
statics are worked out from it, the way the engine's own `styled` works them out for the real component, so
styling the stand-in again (`styled(Card)`) reads the same values as styling the real one:
`_tag` is the `_tag` of the component it wraps, else the tag; `_shouldForwardProp` is the option, else the
wrapped component's; `_target` is the wrapped one's and the option's, joined with a space; `_mapProps` is `composeMapProps` of the option and the wrapped component's (the
component's own runs first), so `styled(Card)` over the stand-in inherits it with no engine; `_styles` is the
wrapped component's list, the own `{ label }` when `name` or `label` is given, then the arguments read as
the engine reads them (`createStyleList` of `../sheet/styleList.ts`). A component is wrapped when it is a function with
`_styles`, a stand-in or a real one.

A `LazyFunction` is `{ standIn, read }`. The stand-in has the `length` it was asked for: Vue gives a
functional component its context only when it declares two parameters. `readVersion` is a counter that a
default style raises when it binds again (development): the real function is made again for the new engine.

The definition is also on the stand-in (`_definition`, not enumerable), which `readStyledDefinition` reads: a tool
finds in it what the component was made from. The object is not frozen. A tool may replace its `options` before the
first render, with a copy that has a key of its own: a binding that reads them from the definition when it makes the
real component (React does, `defaultStyled.ts`) gives that copy to the engine, and a plugin finds the key there
(`PluginBaseRequest.options`). The engine reads no key that it does not know. A component that wraps the stand-in
reads the statics alone, so it does not take the key.

## What it guarantees

- Nothing is made until the stand-in is called, a static is read, or `read` is.
- The statics are enumerable getters, which `withTheme` and `withStyle` copy as descriptors without reading.
- Reading a static makes nothing and binds nothing: they are worked out from the definition on the first
  read and kept. A wrapper that copies them when it is defined (`Object.assign(Component, { _styles:
  Root._styles, ... })`), and `styled(Wrapper)` over it, leave `configure` open.
- The label object of `_styles` is the stand-in's own, not the real component's: equal by content, and
  registered in `labelStyles` like the real one, so a component made over the stand-in finds the labels
  of the chain.
- A handle of a deferred sheet makes nothing when read; it resolves through the stand-in, which makes the
  real sheet on the first `resolve` (or `prepare`).

## Decisions

- A stand-in function, not a wrapper element: the real component's hooks run in the stand-in's render, and
  the tree has no extra level.
- A component selector with no `target` makes the real component: its class name is what the selector is,
  and it depends on the engine's prefix and styles. Documented as a limit; a `target` avoids it.

## Limits

- A selector with no `target` (`${Card}:hover &`) at module level binds the default style.
- Statics are worked out once: a hot reload that replaces the options does not change them, as they
  never depended on the engine.
- `rejectThemedEntries` (a handle of a themed sheet among the styles) is checked when the real component is
  made, not when a static is read.
