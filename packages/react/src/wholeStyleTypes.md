# wholeStyleTypes.ts

Build: both (types only; it has no runtime code).

## What it does

Declares the shape of a whole style, what `createStyle` returns: `Style` (what every platform has), `WebStyle` (the client build), `ServerStyle` (the server build) and `StyleValueSetter`, and the types of the wrappers `withTheme` and `withStyle` make: `WrappedComponent` and `StyleWrapper`. `types.ts` re-exports all of them.

## Why it exists

Part of the split of `types.ts`. It is the top of the type files: it names the styled types, the options and the theme types, and none of them names it.

## The logic

```mermaid
flowchart TD
  parts["themeTypes, optionTypes, styledTypes"] --> base["Style T,E: what every platform has"]
  base --> web["WebStyle: client build, adds apply, css, useStyleValue, ThemeProvider, ThemeScope, useThemeClass, ThemeContext, engine, cache"]
  web --> server["ServerStyle: WebStyle minus ThemeContext, ThemeScope, useThemeClass; useTheme and readTheme"]
  base --> wrapped["WrappedComponent and StyleWrapper"]
```

## Decisions

- `ServerStyle` has no `ThemeContext`, `ThemeScope` or `useThemeClass`; `serverTypes.test.tsx` checks it.
- `PropsTaking` and `WrapperOwnStatics` come from the core: they need no type of React (`types.md`).
- The types are the ones `types.ts` declared, moved with the same names and text.
