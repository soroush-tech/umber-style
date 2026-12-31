# examples.ts

## What it does

Reads the fenced blocks of a page, and puts code in a form in which a copy and its source compare:
without region markers, white space or the comma before a closing bracket.

## Why it exists

Every example of a reference page is copied from a passing test. The copy loses the indentation of
the test and the formatter may wrap it differently, so the two are compared as normalized text: a
page's block has to be part of a test file.

## The logic

```mermaid
flowchart LR
  page["a page"] --> blocks["fenced blocks"]
  blocks --> live{"live?"}
  live -->|yes| run["run by the package's tests"]
  live -->|no| norm["normalizeCode"]
  norm --> found{"part of a normalized test file?"}
```

## Limits

- White space inside a string is dropped too, so a change of spaces in a string is not seen.
- A block is checked against every test file of the workspace: that it is in the test that runs the
  same API is not checked. A very short block can be found by chance.
- `text`, `sh` and other blocks are not checked.
