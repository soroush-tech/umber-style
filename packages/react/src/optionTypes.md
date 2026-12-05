# optionTypes.ts

Build: both (types only; it has no runtime code).

## What it does

Declares the options of the binding: `ServerStyleOptions` (what only the client build takes), `StyleOptions` (of `createStyle`), `DefaultStyleOptions` (of `configure`, with `serverTheme` and its deprecated alias `theme`, and `plugins`, which nothing else of the binding takes), `StyledOptions` and `FilteringStyledOptions` (of `styled(tag, options)`). `types.ts` re-exports all of them.

## Why it exists

Part of the split of `types.ts`. The options sit between the theme (`themeTypes.ts`), which they name, and the styled component types (`styledTypes.ts`), which name them.

## The logic

```mermaid
flowchart TD
  theme["Theme of themeTypes.ts"] --> defaults["DefaultStyleOptions: BindingOptions of Theme, serverTheme, theme, plugins"]
  core["BindingOptions, StylerOptions of the core"] --> opt["StyleOptions: BindingOptions and ServerStyleOptions"]
  core --> defaults
  core --> styled["StyledOptions: shouldForwardProp, target"]
  styled --> filtering["FilteringStyledOptions: shouldForwardProp as a type guard"]
```

## Decisions

- The comment of `shouldForwardProp` on `StyledOptions` lists what a styled component never forwards; `style/types.docs.test.tsx` reads it from this file.
- `StyledOptions<_Props, In>` and `FilteringStyledOptions<Props, Forwarded, In>` carry the parameter of `mapProps` as `In`, `never` by default so that `mapProps` takes any function where nothing captures it (a wrapper that names `StyledOptions<ComponentProps<C>>`). `StyledCall` in `styledTypes.ts` captures `In` from the option the caller wrote. `_Props` keeps its meaning (it changes nothing).
- The types are the ones `types.ts` declared, moved with the same names and text.
