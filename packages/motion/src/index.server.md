# index.server.ts

## What it does

The root entry of `@umber-style/motion` under the `react-server` condition. It exports what `index.ts`
exports, with an `on` of its own: it gives `inView.ts` the component that a server build renders for
`on('enter')` (`setServerStarter(InViewStarter)`) and calls the `on` of `trigger.ts`.

## Why it exists

Only server components need the component. Imported by `inView.ts` itself, a module with `'use client'`
would be in the graph of every app of the package: a Vite build of a Vue or a plain app warns that the
directive may not be preserved. Metro and Node never set the condition, so they resolve the root entry as
they did.

The component is given in the call of `on`, not when the module loads. As a side effect of the import it was
lost through a package that re-exports motion and says `"sideEffects": false` (`react-umber/motion`, or a
component library): the bundler takes each name from the module that declares it and skips those between,
even where `sideEffects` of this package named this file. Declared here, `on` cannot be had without its
module, whoever re-exports it.

```mermaid
flowchart TD
  import["import of @umber-style/motion"] --> cond{"react-server condition?"}
  cond -->|no| index["index.ts: handler.browserEffect is undefined"]
  cond -->|yes| server["index.server.ts: its own on()"] --> set["a call: setServerStarter(InViewStarter), a client reference in a bundler"]
  set --> index
```

## Limits

- The subpaths (`/react`, `/vue`, `/react-native`, `/react-hybrid`) have no such entry. A server component
  takes `on` from the root entry.
