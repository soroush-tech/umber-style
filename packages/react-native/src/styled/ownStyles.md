# ownStyles.ts

## What it does

`createOwnStyles` is made with a styled component and gives, for each render, the native styles of the
component's own styles, in the order the element is given them. It registers the fixed styles when it is
made, keeps what it resolves, and puts the declarations in the order of the web (`webOrder.ts`) where the
order written would give some key another value.

## Why it exists

The web writes the styles of a component into one class, so the cascade decides between them: a state rule
beats a plain declaration written after it, in a later style or in a component over this one. The platform
takes a list item by item, the last wins. One style for each given style is what the platform is best given,
so the order is changed only where it has to be.

## The logic

```mermaid
flowchart TD
  made["the component is made"] --> fixed["the fixed styles are registered"]
  fixed --> know{"object styles only, with a part?"}
  know -->|"yes"| check["isOutOfOrder, every block taken to apply, with a provider's dark scheme and none"]
  render["a render"] --> fn{"function styles ran?"}
  fn -->|"no"| placed{"out of order (known since made)?"}
  fn -->|"yes"| parts{"a part in a result?"}
  parts -->|"yes"| whole{"isOutOfOrder, with the results in their places?"}
  parts -->|"no"| quick{"object styles out of order, or a result writes a key that a block before it sets?"}
  whole -->|"no"| each["resolveEach: one style for each given style"]
  whole -->|"yes"| web["resolveAsWeb: layers of each style, orderAsWeb"]
  quick -->|"no"| each
  quick -->|"yes"| web
  placed -->|"no"| each
  placed -->|"yes"| kept["resolveAsWeb, kept for each theme, scheme, window key and states"]
  each --> plugins["each style through the plugins"]
  web --> plugins
  kept --> plugins
```

## What it guarantees

- A component with no state, media or condition part is resolved as each style alone: nothing is looked at
  in a render but one flag, and for function styles whether a result has a part.
- Where no later declaration would hide an earlier one that the web lets win, the list is the one of one
  style for each given style, with the same registered and kept objects.
- Object styles alone: whether the order matters is decided when the component is made, and the ordered list
  is made once for each thing resolving reads.
- A block of a fixed style is its registered style.

## Decisions

- The check counts two blocks that cannot both apply (a light and a dark scheme) as if they could: the
  ordered list has the same values then.
- An animation shorthand and a longhand count as one key, and so do the two of a transition.
- Function styles are checked in each render, since what they return is known only then. A plain result is
  compared with the keys that the blocks before it set, gathered once; only a result with a part of its own
  makes the whole check run. Rejected: the whole check in each render, which cost about half again as much
  as a render of a component with a function style and a state block.

## Limits

- Where the order is changed, each block is made a native style apart, so the step that cuts a `'none'` name
  from the other animation lists (`toNativeStyle.md`) does not reach across blocks.
- Every scoped block counts as equally near (`webOrder.md`).
