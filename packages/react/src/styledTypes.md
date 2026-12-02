# styledTypes.ts

Build: both (types only; it has no runtime code).

## What it does

Declares the types of a styled component and of what makes one: `PropsOf`, `StyledStatics`, `StyleProp`, `SheetStyleProp`, `StyledComponent`, `CreateStyledComponent`, `StyledFactory`, `StyledTags`, `StyledCall`, `Styled`, `CreateStyled`, and the two small shapes `css()` and a sheet use, `CssFunction` and `SheetDefinition`. `types.ts` re-exports all of them.

`CreateStyledComponent` and `CreateStyled` default their theme to `ThemeRefs<Theme>`, what a style function of the default style sees (#11).

## Why it exists

Part of the split of `types.ts`: these are the types that cost the compiler most, and `scripts/check-type-cost.mjs` guards their cost, so they sit together. They import `themeTypes.ts` and `optionTypes.ts` and nothing above them.

## The logic

```mermaid
flowchart TD
  opts["StyledOptions, FilteringStyledOptions"] --> stCall["StyledCall: with a type guard, only the props it names"]
  theme["Theme, Interpolation"] --> create["CreateStyledComponent: function, template, styles"]
  create --> comp["StyledComponent: props of the tag, own props, as, style"]
  create --> factory["StyledFactory"]
  factory --> tags["StyledTags: one factory for each tag"]
  stCall --> styled["Styled = StyledCall and StyledTags"]
  tags --> styled
  styled --> alias["CreateStyled of Theme"]
```

## Decisions

- The three overloads of `CreateStyledComponent` are in a fixed order (function, template, styles) and `StyledComponent` removes the tag's props that the component's own props name in a form chosen to cost less; the comments in the file give the reasons. They moved as they were.
- `ElementStyle`, `AsProp`, `OwnProps`, `StyleFunctionProps` and `ElementProps` stay private: only this file names them.
