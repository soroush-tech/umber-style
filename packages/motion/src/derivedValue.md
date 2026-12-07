# derivedValue.ts

## What it does

`transformValue(compute, options)` makes a `styleValue` that holds what a function of other values
returns and keeps it current as they change; `mapValue(source, inRange, outRange, options)` is the
common case, `interpolate` over one value. Both are values like any other: they write their own CSS
variable in a rule, never a `style` attribute, and a style reads them as a reference, so the class
never changes.

## The model

- **Dependencies are found by running `compute`.** `styleValue.ts` keeps one module variable, the set
  of values that a tracked run is reading, and `get()` adds the value to it (`trackStyleValueReads`).
  The set is found again on every run, so a branch that reads a value only sometimes is followed: a
  value that was read before and is not now is let go (its `change` listener is removed), a new one is
  listened to. Rejected: dependencies listed by the caller (they drift from the function), and a proxy
  or a getter on the options (no way to see a read without running the function).
- **A computation inside a computation is its own.** `trackStyleValueReads` restores the outer set when
  it ends, so what a nested run reads is not a dependency of the run around it. The members of
  `styleValue` that read the number (`set`, the listeners) use the untracked read, so a `set` made
  inside `compute` does not add a dependency.
- **One run per frame, in the same frame.** A `change` of an input asks for a run in the `update` step,
  once: a run that is already asked for is not asked for again, so several changes in one frame run
  `compute` once. The request is `isImmediate`, so a change made by a function of the `update` step
  (a spring, another derived value) is worked out in that frame, after it, and a chain of derived values
  settles in one frame. Each request is a new function, because a set that already holds a function that
  has run would drop the request.
- **The first value is computed at once**, so the value exists with a number (and a server, with no
  frames, shows it). Where there are no frames nothing recomputes.
- **`mapValue` holds numbers or text.** Number outputs give a value of a number, written with `options.unit`;
  text outputs (colours, lengths with their unit, lists) give a value of text, mixed by `interpolate`. A text
  value takes no `unit`: the text carries its own. A percentage source is read as its number; a text
  value is not a source (it has no number).
- **The result decides the kind of `transformValue`.** The first result is given to `styleValue`: a number
  makes a value of a number, text (not a percentage) a value of text. The kind is then fixed: a later
  result of the other kind is a `TypeError` from the value's `set`, thrown in the `update` step that
  works it out. Rejected: letting the kind change, because the unit and the rule of the variable are
  fixed when the value is made. A text result must be one declaration value (the core checks it).
- **`destroy()`** removes the listeners on the inputs, takes a waiting run out of the loop and destroys
  the value.

```mermaid
flowchart TD
  make["transformValue(compute)"] --> first["run compute, tracking get() calls"]
  first --> val["styleValue(result)"]
  first --> sub["listen to 'change' of each value read"]
  chg["an input changes"] --> asked{"a run asked for?"}
  asked -->|yes| nothing["nothing: one run serves all"]
  asked -->|no| req["frame.update(run, immediate)"]
  req --> run["run compute again, tracking"]
  run --> diff["let go of values no longer read, listen to new ones"]
  diff --> setv["value.set(result)"]
  mapv["mapValue(source, in, out)"] --> interp["interpolate(in, out)"] --> make
  destroyv["destroy()"] --> unsub["remove listeners, cancel the run, destroy the value"]
```
