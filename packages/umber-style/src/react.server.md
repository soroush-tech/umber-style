# react.server.ts

## What it does

Re-exports everything of `@umber-style/react` (`export * from '@umber-style/react'`). It is the file that
`umber-style/react` and `umber-style/react-hybrid` load under the `react-server` export condition.

## Why it exists

The `exports` map names a file for the `react-server` condition. The code is the same re-export as
`react.ts`: the React binding picks its own server build when it is resolved under that condition, so this
file needs no logic of its own (test "the react-server entry exposes createStyle too (it re-exports the
package, which picks its own build)"). For the hybrid entry the condition also swaps the `types` entry to
`shared.server.ts`; for `umber-style/react` the compiler follows the re-export to the server declarations of
the binding.

## The logic

```mermaid
flowchart LR
  cond["react-server condition"] --> file["react.server.ts"]
  file --> pkg["@umber-style/react"]
  pkg --> build["its server build: no hook, no context"]
  cond --> hyb["umber-style/react-hybrid only: types shared.server.ts"]
```

## What it guarantees

- Server components import the server build through the same `umber-style/react` or
  `umber-style/react-hybrid` path.
- The types of `umber-style/react-hybrid` are those of `shared.server.ts`, which has `readTheme` and no
  context; those of `umber-style/react` are the binding's own.

## Limits

- Under this condition the React Native binding is not reachable: it has no server build.
