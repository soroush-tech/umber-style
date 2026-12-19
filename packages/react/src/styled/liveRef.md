# liveRef.ts

Build: client.

## What it does

`createLiveRef(names, user)` makes the ref of an element that reads the live values of `names` (the names of
their variables, from the core's `readLiveNames`): when React gives the element it attaches it to each declared value
(`attachLiveNames`), which writes the variable on it through the CSSOM, and it returns the function that detaches it.
`user` is the `ref` the app gave the styled component, an object or a function; it gets the element too.

## Why it exists

A value written on the elements that read it costs about 0.005 ms, where a declaration in a rule on `:root`
costs a recheck of the whole page (`../../../core/src/theme/liveValue.md`). The element of a styled
component is the one the engine can see, so `styled.ts` gives it this ref in place of the `ref` it was given, and the ref
hands the element on, so the app's `ref` keeps working.

## The logic

```mermaid
flowchart TD
  gets["React gives the element"] --> attach["attachLiveNames(names, element): each declared value writes its variable on it"]
  attach --> user{"the user's ref"}
  user -->|function| invoke["call it with the element; keep what it returns"]
  user -->|object| set["current = element"]
  user -->|none| ret
  invoke --> ret["return the cleanup"]
  set --> ret
  ret --> away["React takes the element away (unmount, or a new ref in the next render)"]
  away --> detach["detach the values; the user's cleanup, or the function with null; current = null"]
```

## Decisions

- A cleanup function is returned, which React 19 calls instead of calling the ref with `null`: one place
  for what has to be undone, and the user's callback ref that returns its own cleanup keeps it (a callback
  that returns nothing is called with `null`, as React would).
- `useLiveRef(names, user)` keeps the ref the same function while the names (joined) and the user's ref are
  the same, with a `useMemo` that every render of a styled component calls (so the order of the hooks never
  changes; `styled.server.ts` runs no hook and does none of this). A render that changes neither does not
  detach and attach the element, write its variable again or call the user's ref again. A component that
  reads no live value gets the user's ref as it is (`styled.ts`).
- The element is typed as `LiveElement` (anything with `style.setProperty` and `removeProperty`), so
  nothing here needs the DOM types.

## Limits

- A tag only: a component that a styled component renders is not given this ref, since it may not hand
  it on; its values are rooted instead (`styled.md`).
