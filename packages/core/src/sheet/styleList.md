# styleList.ts

## What it does

Makes the style list of a styled component, `[...inherited without its label, own label, ...styles]`, and holds what names a
label: `createLabel` (`label` as given, else `name-slot` in kebab-case, else none), `labelStyles` (the shared set
of the `{ label }` objects) and `createStyleList`.

## Why it exists

`createStyler` of the engine and the stand-in of a styled component (`../engine/lazyComponent.ts`) need the same list: the
engine for the real component, the stand-in for its `_styles` before any engine exists. A component made over
either reads that list as `inherited`; it finds the labels by their place in `labelStyles`, to leave the wrapped component's out: a class is named for the last label of the chain alone (#133).
Keeping the construction in one file means the two cannot drift, and `styled(Stand-in)` composes the same
list as `styled(Real)`.

## The logic

```mermaid
flowchart TD
  opts["name, slot, label"] --> label["createLabel"]
  label --> has{"a label?"}
  has -->|yes| own["own = [{ label }], registered in labelStyles"]
  has -->|no| none["own = []"]
  inherited["_styles of the wrapped component, labels left out"] --> list["[...inherited, ...own, ...styles]"]
  own --> list
  none --> list
```

## The data

`labelStyles` is a `WeakSet` under `core.label-styles@1` of the shared registry, so a label made by another
copy of the core is found too. A list is a plain array: style objects, functions and sheet entries.

## What it guarantees

- A component with no `name` and no `label` adds nothing to the list.
- Every label object it makes is in `labelStyles` before the list is returned.
- The list holds one label at most: the component's own. The labels of the wrapped component, also of one made by another copy of the core, are left out.

## Decisions

- Moved out of `../engine/createEngine.ts`, not exported from it: the engine's module is a public entry of the core
  (`export *`), and the list is for the engine and the stand-in only.

## Limits

- A list holds no theme-bound entry check: `createStyler` rejects those, the stand-in does not.
