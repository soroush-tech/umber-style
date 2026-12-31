# runDemos.ts

## What it does

`readDemoPages` tells the pages of a folder with a live demo from those with none. `runDemo` runs one: it
renders (React, or Vue for a block that imports from `vue`), takes a click on each button and leaves. It
returns what is wrong with it, an empty list for a good demo.

## Why it exists

A demo that does not run is found by the package that owns it, with the same checks everywhere. The tests
are written in `src/demos.docs.test.ts` of each package, which says by name which pages have no demo; this
file declares no test, so that a test file never looks empty.

## The logic

```mermaid
flowchart TD
  folder["readDemoPages: the .demo.mdx pages"] --> live{"has a live block?"}
  live -->|no| still["still: compared with the names in the test"]
  live -->|yes| kind{"runDemo: imports from vue?"}
  kind -->|yes| vue["mount an app"]
  kind -->|no| react["render"]
  vue --> press["click each button, unmount"]
  react --> press
  press --> problems["the problems: logged, nothing rendered, a style attribute"]
```

## Limits

- The observers and `matchMedia` are stand-ins: a demo is not checked to react to them.
- A click is all it does: no typing, no scrolling, and no layout in jsdom.
