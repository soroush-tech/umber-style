# runDemos.ts

## What it does

Declares the tests of the live demos of one folder: each demo renders (React, or Vue for a block
that imports from `vue`), takes a click on each button and leaves, with nothing logged.

## Why it exists

A demo that does not run is found by the package that owns it, with the same checks everywhere.

## The logic

```mermaid
flowchart TD
  folder["the .demo.mdx pages"] --> live{"has a live block?"}
  live -->|no| named{"named as still?"}
  named -->|no| fail["the run fails"]
  live -->|yes| kind{"imports from vue?"}
  kind -->|yes| vue["mount an app"]
  kind -->|no| react["render"]
  vue --> press["click each button, unmount, nothing logged"]
  react --> press
```

## Limits

- The observers and `matchMedia` are stand-ins: a demo is not checked to react to them.
- A click is all it does: no typing, no scrolling, and no layout in jsdom.
