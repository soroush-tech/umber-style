# DefaultThemeScope.tsx

Build: client (`'use client'`), exported by the server build as client references (#200).

## What it does

`ThemeScope` and `useThemeClass`: two functions that call the member of the same name of the default
style of the client entry, read from the shared state `react.default-style@1` at the moment they are
called.

## Why it exists

The server build must offer `ThemeScope` and `useThemeClass` to a server component (and to the shared
declarations of `umber-style/react-hybrid`), and a server build runs no hook and holds no context. A
`'use client'` module gives the server component a reference and the browser the code. The client entry
builds these two from its default style (`ThemeValue.tsx`, `defaultStyle.ts`), so this module is a thin
door onto them, and the client entry's own path is unchanged.

## The logic

```mermaid
flowchart TD
  invoked["ThemeScope(props) or useThemeClass()"] --> read["readSharedState 'react.default-style@1'"]
  read --> made{"the client entry made it?"}
  made -->|yes| forward["the default style's ThemeScope / useThemeClass, called in this render"]
  made -->|no| fail["throw: the client build of the package must be in the bundle"]
```

## What it guarantees

- It imports nothing of the client build at run time (only types, erased): a server that loads the server
  build with no bundler, with the server build of React, loads this module without failing.
- A call before any default style exists makes none: the factory throws before the shared state is set, so
  a later `index.ts` still makes its own.
- The hook is called in the render of the component that calls `useThemeClass`, so the rules of hooks hold.

## Decisions

- It reads the shared state and does not import `createDefaultStyle`: the import would pull the whole
  client build, whose files name hooks that the server build of React lacks, into the Node load.
- The factory throws and does not create a default style: a second one would be a second engine.

## Limits

- It needs the client entry (`styled`, `ThemeProvider`, ...) in the bundle of the client components. A
  program that never loads it gets the thrown message when `ThemeScope` renders.
- After `resetForTests` the shared state is empty, so a test that renders it seeds the key first.
