# codeAt.ts

## What it does

`codeAt(text, index)` returns the code point of `text` at `index`, or `NaN` past the end.

## Why it exists

The hand-written readers of the engine compare codes in loops. `codePointAt` returns `undefined` past the
end, which would need a check at each comparison; `NaN` makes every comparison false, so a loop stops on its
own. It is shared by `../style/repairValue.ts` and `cssName.ts`. The loops of
`../server/scanHtml.ts` and `variables.ts` use a private copy each (see "Decisions").

## The logic

```mermaid
flowchart LR
  invoked["codeAt(text, index)"] --> read{"codePointAt(index) is defined?"}
  read -->|yes| code["the code point"]
  read -->|no| nan["NaN"]
```

## What it guarantees

- It is pure and never throws, for any index.
- At the high half of a surrogate pair it gives the whole code point; at the low half it gives the lone low
  surrogate (the behaviour of `codePointAt`).

## Decisions

- `NaN` stands for "none" because every comparison with it is false (the doc comment).
- `../server/scanHtml.ts` and `variables.ts` each have a private `codeAt`, the same function. Their loops run
  for every character of a page, and in the CommonJS build this file is in another chunk, reached through a
  getter, which made those loops about twice as slow in the second copy of the core that a process loads
  (#382).
- `hash.ts` has its own private `codeAt`, which masks to one byte; it does not use this file.
