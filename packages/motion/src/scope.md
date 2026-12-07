# scope.ts

## What it does

`scope(setup)` runs `setup` and returns one `stop()` for everything made while it ran: effects,
listeners, delays and the values of the package. It is a convenience for a component or a page that
makes many such things and wants one place to end them.

## The model

- **A stack of lists, and one hook.** `scope` pushes a list on a module-level stack, runs `setup`, pops
  it. `registerCleanup(cleanup)` pushes onto the list on top, if any, and returns `cleanup`, so a
  creator ends with `return registerCleanup(stop)`. The hook is internal: it is not exported from
  `index.ts`, so a scope is the only public way in.
- **Who registers.** Every effect (`createEffect`), listener (`hover`, `press`, `inView`, `scrollInfo`,
  `resize`), `delay`, and `styleValue` (which every derived value and driver is built on). A value
  registers `() => value.destroy()`, read when the scope stops, because a derived value or a driver wraps
  `destroy` after `styleValue` returns.
- **Synchronous only.** The stack is popped when `setup` returns, so what a callback makes later (a
  `press` start function, a promise) is not collected. A listener that starts something inside its own
  callback owns it.
- **Order and repeat.** Cleanups run last made first (a value is destroyed after the effect that reads
  it was stopped). `stop` runs once. A scope made inside a scope registers its `stop` with the outer one.
- **A throwing setup** ends what it made and throws again: the caller never holds a half-made scope.
- Rejected: a cleanup that throws is not caught; the others after it are not run. The cleanups of this
  package do not throw.

```mermaid
flowchart TD
  s["scope(setup)"] --> push["push a list on the stack"]
  push --> run["run setup"]
  run --> reg["a creator calls registerCleanup"] --> top{"a list on top?"}
  top -->|yes| add["add the cleanup to it"]
  top -->|no| none["return it as it is"]
  run --> thrown{"setup threw?"}
  thrown -->|yes| stopNow["stop what was made, throw again"]
  thrown -->|no| pop["pop the list"] --> out["return stop, registered with the outer scope"]
  out --> later["stop(): the cleanups, last made first, once"]
```
