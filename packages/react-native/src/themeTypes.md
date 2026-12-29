# themeTypes.ts

Build: types only; it has no runtime code.

## What it does

Declares the `Theme` of the binding, the theme type of its default style. The entry `index.ts` re-exports it.

## Why it exists

With React Native typed by the core's `Theme`, a library that needed another type for a member on a phone had to
merge it into the core's interface, which every binding's `Theme` extends: the web bindings then had two types
for one member (#387). A `Theme` of its own takes the phone's members alone. It is in a file of its own, as the
React binding's is, to keep `types.ts` under the size limit of a source file.

## The logic

```mermaid
flowchart TD
  core["core Theme: members every binding shares"] --> theme["Theme extends core Theme"]
  app["declare module '@umber-style/react-native'"] --> theme
  theme --> defaults["./style/defaultStyle.ts: options, styled, useTheme, ThemeContext"]
  shape["createStyle(theme)"] -.->|"infers its own type"| other["Theme is not read"]
```

## Decisions

- It adds no member of its own. Unlike the web bindings' it has no optional `_theme` member: the options and
  `ThemeProvider` here take `T` and a part of `T` as they are, and a type whose members are all optional would
  reject the theme of an app that declares none.
- A member merged into the core's `Theme` is in this one and in the other bindings', and cannot be declared with
  another type in any of them.
- `packages/umber-style/theme-types/` compiles the three bindings' `Theme` with one member of different types,
  and `../tsconfig.bindingTheme.json` compiles `bindingTheme.test.tsx`, where only this `Theme` is extended.
