# is-prop-valid-react-native.ts

## What it does

Re-exports the React Native prop filter of `@umber-style/is-prop-valid/react-native`: the named
`isPropValid` and the default export. It is the file of the subpath
`umber-style/is-prop-valid/react-native`.

## Why it exists

The umbrella gives one install name for the packages an app uses with a binding, and the package has no
root entry, so each platform's filter is a subpath here too. The model is that of
[is-prop-valid-react.ts](is-prop-valid-react.md): `export *`, and the named `isPropValid` given as the default (see there why).

## The logic

```mermaid
flowchart LR
  pkg["@umber-style/is-prop-valid/react-native"] --> file["is-prop-valid-react-native.ts"]
  file --> sub["umber-style/is-prop-valid/react-native"]
```

## What it guarantees

- The function is the package's own, by identity, with its default export, in ESM and CommonJS.
- No code of its own.
