# createEffect.ts

## What it does

`createEffect(writer)` makes an effect: a function `(target, inputs) => cleanup` that writes the inputs
to the target with `writer(target, key, value)`, on the frame loop, at most once per frame. `attrEffect`
and `propEffect` are made with it, and so can be an effect of your own (a canvas, a log, a test double).

## The model

- **Inputs by key.** An input is a number or text (written once) or a source (`get`, and `on('change')`:
  what a `StyleValue` has). A source is listened to; each change marks its key dirty and asks for a write.
- **One write per frame.** The first write has every key dirty and is asked for at creation. A write is a
  function in the `render` step; while one waits, further changes only mark keys. A change made by an
  earlier step of the same frame (a derived value works itself out in `update`) is written in that frame.
- **A function for each write.** Each queued write is a new function. The loop is a set that visits what
  is added during a step, but a function that already ran this frame is in the set and adding it again
  does nothing: a change in the `render` step after this effect wrote would be lost. A new function
  cannot collide with one that ran.
- **Only dirty keys are written**, so one value changing does not rewrite the plain ones.
- **Cleanup** stops each listener, cancels the write that waits, and is registered with the running scope.
  It is safe to call twice.
- **No frames, no writes.** On a server `frame.render` schedules nothing, so nothing is written.
- Validation of keys belongs to the effect built on it (`attrEffect`, `propEffect`), before `createEffect`'s
  effect is called: `createEffect` itself writes whatever its writer does.

```mermaid
flowchart TD
  e["effect(target, inputs)"] --> d["all keys dirty"] --> q["queue a write"]
  e --> l["listen to each source"]
  l --> ch["a source changed"] --> m["mark its key dirty"] --> q
  q --> w{"a write waits?"}
  w -->|yes| none["nothing more"]
  w -->|no| r["frame.render: a new function"]
  r --> run["for each dirty key: writer(target, key, value)"] --> clr["clear the dirty keys"]
  e --> cl["cleanup: stop listening, cancel the write"]
```
