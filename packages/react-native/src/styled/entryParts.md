# entryParts.ts

## What it does

Keeps, beside each sheet entry that depends on the render, what is needed to resolve it again where the
`style` of a styled component is given it (`EntryParts`: the keys of its source, and a `resolve` for the
providers, the window and what the component is doing). `createResolvedCache` keeps the styles resolved so
far, for an entry and for the conditional object styles of a component (`styled.ts`).

## Why it exists

A sheet entry is one native style, registered with the platform and given to a plain `View` as it is, so
its state, media and condition parts are not in it. A styled component can apply them, so they are kept
here by the identity of the entry, in a `WeakMap` shared by every copy of the binding.

## The logic

```mermaid
flowchart TD
  made["createStyle makes an entry whose source has a key"] --> set["setEntryParts(entry, parts)"]
  apply["apply(): an entry copied without a covered key"] --> keep["keepEntryParts(copy, entry)"]
  plugins["useStyle through the plugins"] --> keep2["keepEntryParts(made, entry, transform): the resolved parts go through the plugins too"]
  set --> prop["styleProp.ts: readEntryParts(item) of the style prop"]
  keep --> prop
  keep2 --> prop
```

## The data

`createResolvedCache` is a `WeakMap` from the theme of the condition (a `Map` without one) to a `Map` keyed
by the given id (the index and media key of a component's style, or the window key of an entry), the color
scheme and theme name of the provider, the states that hold (`STATE_ORDER`) and the data attributes that
are on.

## What it guarantees

- An entry with nothing to resolve has no parts.
- An entry keeps its identity, so it is the registered style a plain `View` takes, without its parts.
- A copy of an entry made by the app (`{ ...entry }`, the platform's `flatten` and `compose`) and the
  result of `css()` have no parts: what the entry depends on stays out of them.
- With plugins that change nothing in an entry, `keepEntryParts` copies it, so that the transform of one
  direction is not kept for the entry itself.
