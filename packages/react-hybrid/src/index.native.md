# index.native.ts

## What it does

The file that `@umber-style/react-hybrid` loads under the `react-native` export condition. It re-exports
everything of `@umber-style/react-native` and adds one name the React Native binding does not have:
`ThemeScript`, a function that returns `null`.

## Why it exists

Shared code renders `<ThemeScript ... />` in the head of a page, and the web binding has it. React Native has
no document to put a script in, so the binding has no such component and a shared source would not compile
or run there. This package adds the no-op itself, so the React Native binding keeps its own API;
`sharedCommon.ts` declares the name with the props of the web one (`ThemeScriptProps`).

## The logic

```mermaid
flowchart TD
  hyb["@umber-style/react-hybrid with the react-native condition"] --> file["index.native.ts"]
  file --> pkg["@umber-style/react-native: every name"]
  file --> ts["ThemeScript: returns null"]
```

## What it guarantees

- Every name of the React Native binding, with the same identity; a local `export` wins over the `export *`
  for `ThemeScript` alone.
- `ThemeScript` renders nothing and takes no action, whatever props it is given.

## Limits

- `react-native-umber` and `umber-style/react-native` have no `ThemeScript`: only the hybrid entry has one.
