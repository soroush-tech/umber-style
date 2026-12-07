# pipe.ts

## What it does

`pipe(...fns)` is the composition of functions from left to right: the value goes through each in turn.
`pipe()` with no function returns its input.

## The model

Overloads for one to four steps carry a different type for each step (`number` to `string`); the last
overload takes any number of steps of one type. The implementation is one `reduce`. It is next to `snap`
because the two are made to be used together: `pipe(snap(10), format)`.

```mermaid
flowchart LR
  v["value"] --> a["fn 1"] --> b["fn 2"] --> c["fn n"] --> o["result"]
```
