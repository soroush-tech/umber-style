# reduce.ts

## What it does

The words every motion of this package shares for "the visitor asked for less motion":
the `reduce` option (`'none' | 'end'`), the key of the block that holds the declarations
(`@media (prefers-reduced-motion: reduce)`), the key of the block of a transition (the same query with a
space at its end), and the block of a transition.

## The model

- **`end` is the default.** A motion is decoration; a visitor who set `prefers-reduced-motion` sees
  the element as it is when the motion is over, with no movement: the state it ends on where the motion
  holds it, the element's own style where it does not or never ends. `none` is for the author who wants
  to decide it alone.
- **The block comes after the main declarations and never changes them.** The main rule is exactly what
  it would be with `reduce: 'none'`; the media block only overrides it, so a browser without the query,
  or a visitor without the setting, sees no difference. For an animation the block is built in
  `animation.ts` (it knows the longhands), for a transition here.
- **Two keys, one query.** An object holds one block for each key, so `{ ...animation(), ...on('hover') }`
  would keep only the last block if both used one key. The animation's block is under `REDUCED_MOTION`, the
  transition's under `REDUCED_TRANSITION`, which has a space at its end; the engine writes an at-rule key
  without the spaces at its ends, so the CSS is the same query for each, as two rules. A key per kind is
  enough: two animations spread together also replace each other's longhands.
- A transition is switched off with `transition: none`: the end values (the hovered block) apply
  at once.

```mermaid
flowchart LR
  opt["reduce"] --> d{"'end'?"}
  d -->|no| main["main declarations only"]
  d -->|yes| block["main declarations + the media block after them"]
```
