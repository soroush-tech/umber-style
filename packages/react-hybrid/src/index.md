# index.ts

## What it does

Re-exports everything of `@umber-style/react`. It is what `@umber-style/react-hybrid` loads on the web.

## Why it exists

One source runs on the web and on React Native from one name. The export conditions pick the code (`index.ts`, `index.native.ts`, `index.server.ts`), and the compiler reads the shared types (`shared.ts`, `shared.native.ts`, `shared.server.ts`), so it sees one set of names under each.

## The logic

```mermaid
flowchart TD
  imp["import from @umber-style/react-hybrid"] --> cond{"export condition"}
  cond -->|react-server| server["index.server.ts, types shared.server.ts"]
  cond -->|react-native| native["index.native.ts, types shared.native.ts"]
  cond -->|default| web["index.ts, types shared.ts"]
```

## What it guarantees

- On the web the values are those of the React binding, with the same identity.
- No code of its own.
- `declare module '@umber-style/react-hybrid'` and `declare module 'umber-style/react-hybrid'` both merge into the theme and the switches that the shared types read.
