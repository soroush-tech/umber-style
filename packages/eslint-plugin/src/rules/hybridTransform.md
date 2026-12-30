# hybridTransform.ts

## What it does

`hybrid-transform` checks the function given to `useTransformValue` of `@umber-style/motion/react-hybrid`
(or `motion/hooks` or `motion/hooks/useTransformValue` of `react-hybrid-umber` and of `umber-style/react-hybrid`)
(or of a module of the `sources` setting): it must be written for the stricter platform. In `recommended`
and the oxlint preset.

## The model

- **The function is a worklet on React Native and plain JavaScript on the web.** A source that runs on both
  starts it with `'worklet'`, reads values with `get()` and calls only what a worklet can call.
- **Three reports.** A function with no `'worklet'` first statement (the fix inserts it: on its own line
  at the indent of the first statement, or after the brace for a one-line or empty body; an expression body
  has no place for one and gets no fix). A `.value` read (a hybrid value has `get()` only). A call that is
  not `<x>.get()`, `Math.*` or a function of the file whose body starts with `'worklet'`: it cannot run on
  the UI thread, and the report has no fix or suggestion.
- **Only that entry.** `useTransformValue` of `@umber-style/motion/react` and `/react-native` have their own
  shapes, so they are left alone; a module of `sources` is read as the hybrid entry.
- **Only a function written in place.** A function passed by name is not followed (the rule reads one file,
  and the name may not be a function).

```mermaid
flowchart TD
  start["call of useTransformValue"] --> source{"hybrid entry or listed?"}
  source -->|no| none["nothing"]
  source -->|yes| fn{"function in place?"}
  fn -->|no| none
  fn -->|yes| worklet{"first statement 'worklet'?"}
  worklet -->|no| fix["report, fix when a block"]
  inside["member or call inside it"] --> value{".value?"}
  value -->|yes| noValue["report noValue"]
  inside --> allowed{"get(), Math.*, local worklet?"}
  allowed -->|no| ui["report uiThread"]
```
