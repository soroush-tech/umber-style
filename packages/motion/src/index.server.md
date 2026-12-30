# index.server.ts

## What it does

The root entry of `@umber-style/motion` under the `react-server` condition. It exports what `index.ts`
exports, and gives `inView.ts` the component that a server build renders for `on('enter')`
(`setServerStarter(InViewStarter)`).

## Why it exists

Only server components need the component. Imported by `inView.ts` itself, a module with `'use client'`
would be in the graph of every app of the package: a Vite build of a Vue or a plain app warns that the
directive may not be preserved. Metro and Node never set the condition, so they resolve the root entry as
they did.

The import is a side effect, so `package.json` names the built and the source file of this entry in
`sideEffects`, as `**/index.server.*`: a bundler may not skip it for its re-exports.

```mermaid
flowchart TD
  import["import of @umber-style/motion"] --> cond{"react-server condition?"}
  cond -->|no| index["index.ts: handler.browserEffect is undefined"]
  cond -->|yes| server["index.server.ts"] --> set["setServerStarter(InViewStarter): a client reference in a bundler"]
  set --> index
```

## Limits

- The subpaths (`/react`, `/vue`, `/react-native`, `/react-hybrid`) have no such entry. A server component
  takes `on` from the root entry.
