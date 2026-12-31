# liveDemos.ts

## What it does

A vite plugin that gives the `live` block of a `.demo.mdx` page as a module, so that a test can
import and run it.

## Why it exists

Every package with live demos runs them in its own tests. The plugin is one file that each vitest
config imports, by path: a config is bundled with the files it names.

## The logic

```mermaid
flowchart LR
  id["import of a .demo.mdx?live"] --> found{"a demo page?"}
  found -->|yes| file["the same name in the folder, ending .tsx"]
  file --> block["load: the first live block of the page"]
```

## Limits

- One live block of each page is run: the first.
- The folder holds the pages themselves: it is not searched.
