# is-prop-valid-react.ts

## What it does

Re-exports the React prop filter of `@umber-style/is-prop-valid/react`: the named `isPropValid` and the
default export. It is the file of the subpath `umber-style/is-prop-valid/react`. The Vue and React
Native twins (`is-prop-valid-vue.ts`, `is-prop-valid-react-native.ts`) are the same two lines over their
own subpath.

## Why it exists

The umbrella gives one install name for the packages an app uses with a binding. The package has no
root entry (one filter for each platform, never a merged one), so each platform is a subpath here too:
`import isPropValid from 'umber-style/is-prop-valid/react'` works as it does from the package.

## The logic

```mermaid
flowchart LR
  pkg["@umber-style/is-prop-valid/react"] --> star["export *: isPropValid"]
  pkg --> def["export { isPropValid as default }"]
  star --> file["is-prop-valid-react.ts"]
  def --> file
  file --> sub["umber-style/is-prop-valid/react"]
```

## What it guarantees

- `export *` does not carry a default export, so the default is given on its own line: without it
  the subpath would have `isPropValid` by name and no default. It is the named `isPropValid`, not the package's
  `default`: a CommonJS build reads the package through the Node interop, which gives the whole module as its
  default, so `export { default } from` would hand on the module object.
- The function is the package's own, by identity, in ESM and CommonJS (`umberSubpaths.test.ts`;
  `pnpm smoke:packed` loads the packed subpaths both ways and calls them).
- No root `umber-style/is-prop-valid`, as in the package.
- No code of its own.
