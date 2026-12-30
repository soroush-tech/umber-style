# is-prop-valid.ts

## What it does

Re-exports `@umber-style/is-prop-valid/react`, the default export too. It is `react-hybrid-umber/is-prop-valid` on the web.

## Why it exists

A shared component filters props for the platform it runs on, so one path gives the filter of each: the `react-native` condition loads `is-prop-valid.native.ts`.

## The logic

```mermaid
flowchart TD
  imp["react-hybrid-umber/is-prop-valid"] --> cond{"react-native condition?"}
  cond -->|yes| native["is-prop-valid.native.ts: the props of React Native"]
  cond -->|no| web["is-prop-valid.ts: the props of the web"]
```

## What it guarantees

- The same function as the filter of the platform, with the same identity.
- The default export is also the named one, `isPropValid`.
