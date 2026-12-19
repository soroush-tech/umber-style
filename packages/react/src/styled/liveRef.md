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
  gets["React gives the element"] --> own{"a component's ref (tokens): a DOM element with one of the classes?"}
  own -->|no| rootit["rootLiveNames(names); reached"]
  own -->|"yes, or a tag"| attach["attachLiveNames(names, element): each declared value writes its variable on it"]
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

- A component that a styled component renders is given this ref too, with `tokens`, the classes of the
  styled component that read the names (the classes of `className` that read a name). The ref attaches only
  a DOM element (`nodeType` 1, with `style.setProperty`) whose `classList` has one of them: the variable of
  an element reaches only it and what it holds, so an element without the class, a class component
  instance, `null` or anything else gets the names rooted instead. The class is checked when React gives the
  element, not again if the class later goes.
- A component that never gives the ref to anything is found after the commit: `reached` is set by the ref
  and cleared by its cleanup, and a layout effect that every render calls (the order of the hooks never
  changes, and with no names it is one comparison) roots the names when it is still false. React gives the
  refs of the elements below before it runs the layout effect of the component above. Rooting is for good
  and keeps the rule on `:root` in step, so a value is never stale, only slower.
- A tag keeps the plain attach: the engine put the class on it itself, so it is not checked.
