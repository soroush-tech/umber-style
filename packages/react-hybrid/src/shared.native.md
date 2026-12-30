# shared.native.ts

## What it does

Declares the types of `@umber-style/react-hybrid` for the compiler under the `react-native` condition: the
types of `shared.ts`, plus the loading of `@umber-style/react-native`. It re-exports `shared.ts` whole and
names one type of the binding (`NativeStyleObject`), which makes the declaration file import it. It has types
and declarations only; it is never loaded as code (the built `shared.native.mjs` exists only because every entry
of the build has code).

## Why it exists

The `native` part of a shared style is checked against the platform's styles through a merge: the binding
fills the core's `NativeStyleTypes` (`packages/react-native/src/native/nativeStyle.ts`) and a program that does
not load the binding leaves it empty, so the part takes any key. The same merge gives `MotionOptions['animated']`
the binding's `AnimatedDriver` (`packages/react-native/src/types.ts`, #290); without it the driver is opaque. The shared declarations used to import three
types from the binding, which loaded it in every program, and a web app without `react-native` failed with
TS2307 on its declarations (#278). They now import them from the core, so nothing loads the binding unless this
file does; this file does it for an app compiled with `customConditions: ['react-native']`, whose `native`
part stays checked.

```mermaid
flowchart TD
  cond{"export condition of @umber-style/react-hybrid"} -->|"react-server"| server["shared.server.ts"]
  cond -->|"react-native"| native["shared.native.ts"]
  cond -->|"any other"| shared["shared.ts"]
  native --> shared
  native --> rn["@umber-style/react-native: merges NativeStyleObject into NativeStyleTypes"]
  shared --> common["sharedCommon.ts: core, core/internal, react only"]
  server --> common
```

## What it guarantees

- Under `react-native`, `native: { notAStyle: 1 }` is an error (checked by `tsconfig.native.json` and
  `tsconfig.strict.native.json` of the workspace, and by `pnpm smoke:packed` from the tarballs).
- Under `react-native`, `MotionOptions['animated']` is the binding's `AnimatedDriver` (checked by
  `sharedTypes.test.tsx` and by `pnpm smoke:packed`).
- Under any other condition the declarations load no `react-native` types.

## Decisions

- A named type re-export, not `import type {} from '@umber-style/react-native'`: the bundler keeps the type
  re-export in the `.d.cts` as well, where it dropped the empty and the side-effect imports.
- An app on the web with no `react-native` condition has an unchecked `native` part. A hybrid library compiled
  without the condition restores it with `import type {} from '@umber-style/react-native'` in one of its files
  (the merge applies to the whole program).

## Limits

- The file depends on `@umber-style/react-native` being installed when the condition is on; an app that sets the
  condition has `react-native`.
