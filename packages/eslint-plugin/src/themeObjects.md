# themeObjects.ts

## What it does

`findThemes(context, report)` returns the listeners that find every theme object of a file, once each, and
give each with the import of the API it was given to. `resolveObject` turns an argument into the object it
is, or the `const` of the file that holds it, one level deep.

A theme is an object given to:

- `defineTheme(theme)`, `createTheme(theme)` and `createStyle(theme, options)`: the first argument;
- `configure({ serverTheme })`, and `theme`, its older name: that property of the options;
- `<ThemeProvider theme={...}>`, and each value of `<ThemeProvider themes={{ ... }}>`.

All of them imported from `umber-style`, `umber-style/*` or `@umber-style/*` (`findImport`).

## Why it exists

Which objects are themes is a fact about the engine, and three rules of #240 and later act on it. This is the
one place that knows it. A theme that nothing ever gives to those APIs, such as a table of numbers the app
keeps, is not one and never reported.

```mermaid
flowchart TD
  callNode["CallExpression"] --> api{"findImport of the callee"}
  api -->|"defineTheme, createTheme, createStyle"| first["first argument"]
  api -->|configure| options["first argument as an object: serverTheme, theme"]
  jsx["JSXOpeningElement"] --> provider{"ThemeProvider from UmberStyle?"}
  provider --> theme["theme attribute"]
  provider --> themes["themes attribute, as an object: each value"]
  first --> resolve["resolveObject: the object, or the const that holds it"]
  options --> resolve
  theme --> resolve
  themes --> resolve
  resolve --> once{"seen before?"}
  once -->|no| report["report({ theme, api })"]
```

## Decisions

- **One level of indirection.** `const theme = {...}; createStyle(theme)` is followed, and the report is at
  the object of the `const`. A `const` that holds another identifier, a `let`, a parameter, a destructured
  name, an import from another file and a call (`createStyle(makeTheme())`) are not: without types the
  tree has nothing to say about them. They are the Limits of the rules.
- **Each object once.** A theme given to two APIs, or the same `const` to `createStyle` and
  `ThemeProvider`, is visited the first time only, so a rule never reports the same literal twice.
- **`themes` values are themes the same way**: an object or a `const`. A `themes` that is itself a `const`
  of the file is read, and so is each value in it that is a `const`, which is two levels in all, one for
  each hop.
- `createTheme` is named although the core has `defineTheme` only: the task names both, and a function
  that does not exist for a package is never imported from it.
