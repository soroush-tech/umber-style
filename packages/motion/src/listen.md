# listen.ts

## What it does

Two tiny helpers of the listeners: `listen(target, type, handler, options)` adds an event listener and
returns what removes it, and `noop`, the cleanup that a listener returns where there is no window.

## The model

`listen` takes the event type as a string and the event type as a generic, so a listener on an `Element`
can ask for a `PointerEvent` without the overloads of `addEventListener` (which only know the events of
an `HTMLElement`). It does not register with a scope: the public function that uses it does, once, for
all its listeners.

```mermaid
flowchart LR
  a["listen(target, type, handler)"] --> add["addEventListener"] --> r["returns removeEventListener"]
  s["no window"] --> n["noop"]
```
