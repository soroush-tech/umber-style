# hosted.ts

## What it does

The framework-free parts that the hooks of `react.ts` and the composables of `vue.ts` share: a value that
a component owns (`createHostedValue`), the `animate` of a component (`createScopedAnimate`) and the props
of a toggle (`TOGGLE_ON_PROPS`, `TOGGLE_OFF_PROPS`). It imports no framework, so it is plain code with its
own tests (`hosted.test.ts`).

## Why it exists

A value made with `styleValue` declares its rule and takes its name from a counter, which suits a module.
A component needs the opposite on both counts: a server and a browser must name the variable alike (the
framework's own id), and the rule must be declared when the component mounts and removed when it
unmounts, because a render may run twice or never commit. The bindings solve that for `useStyleValue`;
this file solves it once for every value of this package, so the hooks stay thin.

## The model

- **A host.** `styleValue` reads a symbol key, `VALUE_HOST`, in its options (`styleValue.ts`, not exported
  from the entry). The host gives the name and, back, a `mount` function that declares the rule with the
  number the value holds then. Derived values (`springValue`, `transformValue`, `mapValue`) pass their
  options on to `styleValue`, so the symbol travels with no code of its own: object rest and spread keep
  symbol keys. The public `StyleValueOptions` type does not have it.
- **`createHostedValue(cache, name, options, make)`** makes the value with `make`, given the options
  that carry the cache and the host, and returns `{ value, mount }`. `mount()` declares the rule and
  returns the function for the unmount: it removes the rule at once, and destroys the value in a
  microtask unless something mounted it again by then.
- **Why a microtask.** React's strict mode runs an effect, its cleanup and the effect again in one
  commit. Destroying at the cleanup would hand the second mount a dead value. The count of mounts is
  checked in the microtask, after both have run.
- **`createScopedAnimate`** wraps `animate` and keeps the controls that are running; `stopAll` stops
  them. `scope()` cannot do this job: it collects what is made while its setup runs, and an animation
  started later from an event handler is not made then.

```mermaid
flowchart TD
  hook["useMotionValue and the others, in render"] --> make["createHostedValue: make the value with the cache, the name and a host"]
  make --> bare["the value exists, no rule yet: a server render stops here"]
  bare --> mounted["the component mounts: host.mount declares the rule"]
  mounted --> unmounted["the component unmounts: the rule is removed"]
  unmounted --> again{"mounted again before the microtask?"}
  again -->|yes| mounted
  again -->|no| destroy["value.destroy(): listeners and inputs released"]
  animate["useAnimate: animate(...)"] --> remember["controls kept while they run"]
  remember --> stop["unmount: stopAll"]
```

## What it guarantees

- A hosted value declares nothing until mounted, so a server render writes no rule and a render that
  never commits writes none either.
- It survives strict mode's unmount and mount, and is destroyed after the real unmount.
- The variable is the one the hook named, whatever the counter of `styleValue` says: values of the
  engine keep their own numbers (`hosted.test.ts`).

## Limits

- A component that unmounts and mounts again after a microtask (an offscreen subtree that React brings back
  with its state) has a destroyed value: it holds its last number and no longer changes.
- A value made in a render that never commits is not destroyed: it holds its listeners on its inputs until
  they are collected.
