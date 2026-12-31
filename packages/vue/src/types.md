# types.ts

## What it does

Types only: the public types of the Vue binding. The main one is `Style<T>`, what `createStyle` and
`bindEngine` return. It also holds `Theme` (the default style's theme, augmentable), the options
(`StyleOptions`, `StyledOptions`, `FilteringStyledOptions`), the `styled` types (`Styled`, `StyledFactory`,
`StyledTags`, `StyledComponent`, `StyledStatics`, `CreateStyled`), the style props (`StyleProp`,
`SheetStyleProp`), `CssFunction`, `Sheet`, `StyleValueRef` (what `useStyleValue` gives: a ref-shaped value, also of a percentage), and the props of
`ThemeProvider` and `Global`. `ThemeSet` is declared in `themeTypes.ts` and re-exported here. It re-exports many style types of the core, `StateName` and `StateKey` of the state keys among them.

## Why it exists

An app annotates with these types and augments `Theme` so `styled`, `useTheme` and `ThemeProvider` of the
default style are typed. The core types are re-exported so an app imports them from `@umber-style/vue`
alone. Importers: `createStyle.ts`, `defaultStyle.ts`, `styled.ts`, and `index.ts` (`export *`).

## The logic

```mermaid
flowchart TD
  core["core types"] --> re["re-exported: CSSObject, SheetEntry, WebStyleObject, ..."]
  core --> th["Theme extends the core's Theme"]
  th --> aug["an app adds members by declare module"]
  aug --> def["default style's styled, useTheme, ThemeProvider"]
  def --> styleNode["Style of T: members of one engine"]
  styleNode --> sf["StyledFactory: function form, template form, styles form"]
  sf --> sc["StyledComponent: functional component with statics"]
```

## The data

- `Theme` extends the core's `Theme`, so it has the shape of the themes an app registers in `Register`, re-exported from the core (`types.md` of the core). It has an optional `_theme?: never` member only so it is not empty. An
  app augments `@umber-style/vue` for Vue alone, or `@umber-style/core` for a theme every binding shares.
- `StyledFactory<T>` has four call forms in a fixed order: a function style, a template whose functions
  type the attributes they name, a template with a styled component in it (a selector), then styles
  (styles last, so a mistake in a style object is reported against a style). The first, second and last
  take a type argument `P`, inferred from the annotation of a function style: the attributes a function
  reads are `Record<string, unknown>` with `P` over them, through a private mapped type (`OwnStyleProps`)
  that makes `theme` `unknown`, so an annotation of `theme` is checked against `ThemeRefs<T>`. The
  component is untyped either way (#117). A styled component is a function too, so the first template form
  takes no component selector: its parameter would be inferred as the props of the style.
- `PropsOf<C>` is the props of an intrinsic element, of a component with `$props`, or of a functional
  component.
- `Style<T>.useStyle` has three overloads: an object sheet returns itself, a sheet made from a function
  (`Sheet & ThemedEntries<K>`) is resolved, and the general `Sheet<S>`.
- `StyleProp` is what the style attribute of a styled component takes: entries, handles, plain style
  objects, falsy values and nested lists. `SheetStyleProp` takes entries only (#89): an entry, a handle,
  `false`, `null`, `undefined` and nested lists; a plain object and a string are type errors. Both are
  new in 0.9.0.
- `StyleSheet.create` given a function returns `Sheet & ThemedEntries<K>`: a handle for each name.
- `Style<T>.useStyleValue` returns a `StyleValueRef`: the core's `LiveValue` with a `value` of a ref's shape.

## What it guarantees

- A style function, a function sheet, `keyframes`, `globalStyles` and `Global` read the theme as `ThemeRefs<T>` (`@umber-style/core`, `themeRefs.md`); `useTheme`, `ThemeProvider`, `themeClass` and `when` keep the real `T`. `Interpolation` and `CreateStyled` default to `ThemeRefs<Theme>`, and a private `View<T>` is `NoInfer<ThemeRefs<T>>` so that the theme stays out of the inference of a sheet's names (#11).
- A styled component takes any attribute, with `style` typed `StyleProp`
  (`FunctionalComponent<Record<string, unknown> & { style?: StyleProp }>`): a string is a type error. Vue's
  `CSSProperties` is not added to it, unlike React. Nothing changes at run time (#92).
- `StyledStatics._styles` and `_tag` are what lets a styled component be flattened when styled again.
- `Sheet.resolve` is the only run-time member of a sheet made from a function.
- No run-time code is in the file: importing it adds nothing to a bundle.

## Decisions

- Every type of the core that the declarations of this package name is re-exported here (#108): a library that depends on the binding alone and hands an API on as a value gets declarations that name these types, and a package manager that lets a package see only what it lists cannot resolve them through `@umber-style/core`. TypeScript names a type through a re-export it can reach, so the binding is that path. `pnpm smoke:packed` lists what the built declarations name from the core and the entry does not export (`scripts/public-types.md`), and fails on one.
- `mapProps` is checked at the factory, as in the React binding (`packages/react/src/styledTypes.md`): `Styled` captures the parameter `In` of `mapProps` from its option (`StyledOptions<In>`, `never` by default) and `StyledFactory<T, In>` gives each call signature `this: MapPropsFits<StyleAttributes<P>, In>`, so (with a `MapPropsFits` of this file's own) the attributes of the component (any attribute and the props `P` of an annotated style) must fit the parameter. The result is checked only where it is annotated.
- `FilteringStyledOptions` only types the guard of `shouldForwardProp`, since a Vue styled component takes any
  attribute but `style` (the comment says so).
- `useThemeClass` and `useTheme` return `ComputedRef`s, called in `setup`.

## Limits

- `Theme` takes its members from the app, which registers its themes in `Register` or augments `Theme`; the file does not know the app's tokens.
- The style attribute of a styled component is still untyped (`Record<string, unknown>`): typing it as
  `StyleProp` makes three existing tests fail to compile (they pass a value typed `unknown` or `object`, and
  a string to check the error), so that change waits for a decision.

## The props of a set

`ThemeSetProviderProps<T>` is a member of the union that `ThemeProvider` takes. Vue components are not generic, so the names are `string` here and a name that is not one of `themes` is a `TypeError` at run time. `ThemeSet<T>` is the set that a provider gives below it. `theme` is a name there (it controls the provider), and `switchKey` makes a nested provider a switch of its own; there is no `mode`.
