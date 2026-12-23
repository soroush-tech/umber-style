# themeTypes.ts

Build: both (types only; it has no runtime code).

## What it does

Declares the `Theme` of the binding and `Interpolation` over it, and the props of the components that take a theme or a cache: `ThemeProviderProps`, `WebThemeProviderProps`, `ThemeScopeProps`, `CacheProviderProps` and `GlobalProps`. `types.ts` re-exports all of them.

## Why it exists

`types.ts` held every public type in one file of 663 lines. This is the part with nothing below it: it imports the core's types and React's, and no other file of the package, so the three files that follow (`optionTypes.ts`, `styledTypes.ts`, `wholeStyleTypes.ts`) can import it without a cycle.

## The logic

```mermaid
flowchart TD
  core["types of @umber-style/core"] --> theme["Theme extends core Theme"]
  theme --> interp["Interpolation: core Interpolation over ThemeRefs of Theme"]
  core --> input["ProviderThemeInput: ThemeInput, or any object while Theme has no member"]
  input --> props["ThemeProviderProps, WebThemeProviderProps"]
  core --> others["ThemeScopeProps, CacheProviderProps, GlobalProps"]
```

## Decisions

- `ProviderThemeInput` and `UntypedThemeFunction` stay private to the file: only `ThemeProviderProps` uses them, and the comments say why a `Theme` with no member needs them.
- Nothing here is new: the types are the ones `types.ts` declared, moved by concern, with the same names and the same text.

## The props of a set

`ThemeSetProviderProps<T, N>` (and `WebThemeSetProviderProps`) is the second call signature of `ThemeProvider`,
listed before the one for `theme` so that `createElement(ThemeProvider, { theme })` still infers from the last.
`N` is inferred from the keys of `themes`; `defaultTheme`, `theme` (a name), `colorSchemes` and `system` take
`NoInfer<N>`, so a name that is no key is a type error. A value that is `never` for the key `system` rejects it as a
name. `colorScheme` and `isRoot` are `never` there; `theme` is a name (`NoInfer<N>`), which controls the provider, and a
theme object is a type error. `switchKey` is a string. `ThemeProviderProps` is unchanged. `ThemeSet<T>` is the
set that the context holds, with the shape of the options of `themeScript`.

`SwitchThemeResult<Themes>` is what `useSwitchTheme` returns and `SelectThemeResult<Themes>` what
`useSelectTheme` does. Both take and report the names of `themes` and `'system'`: the type cannot tell whether
the provider follows the device, which is a runtime prop, so it always has it. `system` of a set's props is
`boolean` or the two names, and `ThemeSet.system` is undefined where the device is not followed.
