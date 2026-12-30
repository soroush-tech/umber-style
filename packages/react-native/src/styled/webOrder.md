# webOrder.ts

## What it does

Orders the styles of a `style` prop, and the styles of a component (`ownStyles.md`), as the web orders them. `addLayers` splits one item into layers: the
declarations of each of its blocks that applies, with the block of the list it belongs to.
`orderAsWeb(items, root, merge)` gives the styles to put on the element, so that for each key the value
that the platform takes (the last) is the one the web computes. `isMisordered(items, root)` says whether the
items as written would give some key another value.

## Why it exists

The web writes the items of a `style` list, and the styles of a component, into one class each. Which declaration wins is then the cascade's
answer, not the order of the list: a state rule beats a plain declaration written after it. The platform
merges a list item by item, so the binding has to put the declarations in the cascade's order itself.

## The model

The items are merged as one style: blocks with the same key are one block, at the place where the key
first came, and the width blocks are in ascending or descending order (`orderBreakpoints` of the core).
Rules are written block by block, a block's own declarations before the blocks in it. Between two layers:

1. more `state()` and `&[data-name]` keys on the way to the block win (the specificity of the selector);
2. then a block under a theme, a theme name or a provider's color scheme wins (the web scopes its rule,
   and a scoped rule beats one that is not); a scheme that the system decides is a media query there;
3. then the later rule wins.

```mermaid
flowchart TD
  item["each item of the style prop"] --> layers["addLayers: one layer for each block that applies"]
  layers --> number["number the blocks of the merged list in the order the web writes them"]
  number --> own["sort the layers of each item"]
  own --> q{"must a layer of an earlier item win over a later one that writes the same key, or a shorthand of it?"}
  q -->|"no"| apart["one style for each item: its layers merged"]
  q -->|"yes"| all["every layer apart, sorted"]
```

## What it guarantees

- A list where nothing changes its place keeps one style for each item, and an item with nothing to
  resolve is the same object.
- Shorthands follow the order given: `dropCovered` (`../native/shorthands.md`) runs on the result.
- The expected values of `webOrder.test.tsx` are the ones Chromium computes for the web binding.

## Decisions

- The component's own styles and the `style` prop are ordered apart, each by this rule, and the prop comes
  after the component: it wins over its styles, their states included, as on the web.
- Items stay apart where they can, so that a registered style reaches the platform as it is.

## Limits

- Every scoped block counts as equally near. On the web, the nearer scope wins between two, under
  nested providers.
