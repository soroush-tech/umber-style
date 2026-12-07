# types.ts

Build: both (types only; it has no runtime code).

## What it does

It is the entry of the public types of the binding. It holds the types of the core that an app annotates with (the re-export below), and re-exports, with `export type *`, the four files that hold the rest: `themeTypes.ts` (`Theme`, `Interpolation`, the props of the providers and of `Global`), `optionTypes.ts` (the options), `styledTypes.ts` (the styled component types, `CssFunction`, `SheetDefinition`) and `wholeStyleTypes.ts` (`Style`, `WebStyle`, `ServerStyle`, the wrappers). Together they hold: the options (`StyleOptions`, `DefaultStyleOptions`,
`ServerStyleOptions`, `StyledOptions`), the theme (`Theme`), the styled component types (`Styled`,
`StyledComponent`, `CreateStyledComponent`, `StyledStatics`, `StyleProp`, `SheetStyleProp`, `PropsOf`),
the props of the
components (`ThemeProviderProps`, `WebThemeProviderProps`, `ThemeScopeProps`, `CacheProviderProps`,
`GlobalProps`), the setter and the hook of `useStyleValue` (`StyleValueSetter`, `StyleValueHook`), the wrappers of `withTheme` and
`withStyle` (`WrappedComponent`, `StyleWrapper`, and `PropsTaking`, re-exported from the core), and the shape of a whole style (`Style`, `WebStyle`, `ServerStyle`). It re-exports the style
types of the core that an app annotates with, `StateName` and `StateKey` of the state keys among them.

`DefaultStyleOptions` carries `serverTheme`, the theme that server components read (`useTheme()`, `withTheme`,
function styles of the server build), and `theme`, its deprecated alias that the client build still reads as
its base theme (`@deprecated` in the JSDoc); when both are given `serverTheme` wins in the server build.

`ThemeRefs` and `ThemeScriptOptions` are re-exported from the core with the other types the declarations name (#108): the signatures below name it, and a library's declarations name it through this package.

## Why it exists

Every other file of the package types its API against these, and both entries re-export them
(`export * from './types'`). They have one entry so the client and server builds name the same types, and an
app augments one `Theme`. The types lived in one file of 663 lines until they were split by concern; the
four files import one another in a line (`themeTypes`, `optionTypes`, `styledTypes`, `wholeStyleTypes`), never back.

## The logic

```mermaid
flowchart TD
  core["types of @umber-style/core"] --> theme["Theme extends core Theme"]
  core --> reexp["re-exported style types"]
  theme --> styleNode["Style T,E: what every platform has, withTheme and withStyle among it"]
  styleNode --> wrapped["WrappedComponent C,Name: props of C with ref, minus Name; statics of C"]
  styleNode --> web["WebStyle: client build, adds apply, css, useStyleValue, ThemeProvider, ThemeScope, useThemeClass, ThemeContext, engine, cache"]
  web --> server["ServerStyle: WebStyle minus ThemeContext, ThemeScope, useThemeClass; useTheme + readTheme"]
  opts["StyledOptions, StyleOptions"] --> styledT["CreateStyledComponent: function, template, styles"]
  styledT --> comp["StyledComponent: props of tag + own props + as + style"]
```

## The data

- `Theme` extends the core's `Theme`, so it has the shape of the themes an app registers in `Register` (`types.md` of the core). `Register` is re-exported from the core, so a library merges into it with `declare module '@umber-style/react'`. An app augments `Theme` with `declare module '@umber-style/react'` or, for
  every binding, `'@umber-style/core'`.
- `StyleProp` takes sheet entries, handles (`ThemedEntry`), style objects, React's `CSSProperties` (not with
  `isStrict`), arrays, and falsy values.
- `SheetStyleProp` takes sheet entries only (#89): an entry, a handle, `false`, `null`, `undefined` and
  nested lists of them. A plain object and a string are type errors. It is assignable to `StyleProp`, so a
  design system passes it on to a part as it is.
- `Style.StyleSheet.create` given a function returns `SheetDefinition & ThemedEntries<K>`: one handle for
  each name, the names that pass through excepted (`packages/core/src/sheet/themedEntry.md`), so a misspelt name is a type error.
  `useStyle` has an overload for that intersection, before the general one, which returns the entries.
- `withTheme` and `withStyle(sheet)` take a component `C` whose props take the value at `theme` (or
  `styles`): `PropsTaking` puts the value there where the prop does not take it, so a component whose prop
  is of another type fails the constraint. `withStyle` has the three overloads of `useStyle`, and each
  returns a `StyleWrapper` of what that overload returns. The wrapper is `WrappedComponent<C, Name>`:
  `ComponentPropsWithRef<C>` without `Name`, and `C` without the statics React reads (`WrapperOwnStatics`
  of the core). `PropsTaking` and `WrapperOwnStatics` need no type of React, so they are in the core,
  once for both bindings (`packages/core/src/engine/createComponentWrappers.md`); the two types built on React's are here.
- `StyledComponent` removes from the tag's props the keys that the component's own props name, in a form
  chosen to cost the compiler less (the comment in the file explains the order of the tests).

## What it guarantees

- `ServerStyle` has no `ThemeContext`, `ThemeScope` or `useThemeClass`; `serverTypes.test.tsx` checks `useTheme`, `readTheme` and the missing
  `ThemeContext` on the value.
- The three overloads of `CreateStyledComponent` are in a fixed order: function, template, styles (comment in
  the file).
- A budget of type instantiations guards the cost of these types: `scripts/check-type-cost.mjs` (see its
  sidecar); the type tests are the `*.types.test.tsx` files beside this one.

## Decisions

- Every type of the core that the declarations of this package name is re-exported here (#108): a library that depends on the binding alone and hands an API on as a value gets declarations that name these types, and a package manager that lets a package see only what it lists cannot resolve them through `@umber-style/core`. TypeScript names a type through a re-export it can reach, so the binding is that path. `pnpm smoke:packed` lists what the built declarations name from the core and the entry does not export (`scripts/public-types.md`), and fails on one. `CachePlugin`, the type of the `plugins` option of the engine and the cache (#113), is one of them. `PropsTaking` and `WrapperOwnStatics` come from the main entry of the core, not from `@umber-style/core/internal`, which is not for apps.
- Props are not inferred from the values of a template: a styled component among them is a selector.
- `_Props` of `StyledOptions` changes nothing; it lets a wrapper name `StyledOptions<ComponentProps<C>>`.

## Limits

- The reason for each shape of conditional type is in the comments of the file; the code does not record
  more.
