# reduce.ts

## What it does

The words every motion of this package shares for "the visitor asked for less motion":
the `reduce` option (`'none' | 'end'`), the key of the block that holds the declarations
(`@media (prefers-reduced-motion: reduce)`), and the block of a transition.

## The model

- **`end` is the default.** A motion is decoration; a visitor who set `prefers-reduced-motion` gets
  the state the motion would have ended on, with no movement. `none` is for the author who wants to
  decide it alone.
- **The block comes after the main declarations and never changes them.** The main rule is exactly what
  it would be with `reduce: 'none'`; the media block only overrides it, so a browser without the query,
  or a visitor without the setting, sees no difference. For an animation the block is built in
  `animation.ts` (it knows the longhands), for a transition here.
- A transition is switched off with `transition: none`: the end values (the hovered block) apply
  at once.

```mermaid
flowchart LR
  opt["reduce"] --> d{"'end'?"}
  d -->|no| main["main declarations only"]
  d -->|yes| block["main declarations + the media block after them"]
```
