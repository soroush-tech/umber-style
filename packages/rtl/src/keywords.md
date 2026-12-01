# keywords.ts

## What it does

`swapKeywords(value, first, second)` writes each word of `value` that is `first` as `second`, and each that
is `second` as `first`, and keeps every other word and the text around them. `index.ts` uses it for `left`
and `right` in `float`, `clear` and `text-align`, and for `ltr` and `rtl` in `direction`.

## Why it exists

These properties say a side by a keyword, and the keyword of the other side is all that changes.

## The logic

```mermaid
flowchart LR
  value["value"] --> words["mapWords (values.ts)"]
  words --> each{"the word"}
  each -->|first| second["second"]
  each -->|second| first["first"]
  each -->|other| same["the word"]
```

## What it guarantees

- Only whole words are swapped: `inline-start`, `start`, `end`, `justify-all` and `lefty` stay.
- `!important` and the spacing of the value stay as they were.

## Limits

- The keywords are compared as written, in lowercase.
