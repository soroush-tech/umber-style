# carryStyles.ts

## What it does

`readCarried(found, earlier, registered)` gives what the `carry` of each composing value of a class
(`../style/composing.md`) brings from `earlier`, the classes under it. `hasCarry` says whether any of the
values has one. The class maker (`makeClass.md`) merges what is carried in front of the styles.

## Why it exists

A styled component writes its styles in two or three classes: the base, the props class after it, and the
override class of what comes in through `style` or `className`. A value in a later class is compiled
without the styles of the earlier ones, so it asks for what it needs of them. The stylers name those
classes in `ClassOptions.carries`. The class maker carries, not the styler, so that the merged style is
searched once for `carry`, `finish` and the class name.

## The logic

```mermaid
flowchart TD
  given["a class made with carries: the styles merged and searched"] --> any{"a composing value with a carry?"}
  any -->|no| same["the merged style as it is"]
  any -->|yes| read["the registered style of each class in carries, each as finishStyle gives it, merged"]
  read --> carry["carry(that style) of each value"]
  carry --> out["the carried styles merged in front of the styles, and searched again"]
```

## What it guarantees

- `carry` sees what the earlier classes compile to, not the styles with their marks: what one of them
  composed is there. A class that a plugin gave with no style (`findBase`) is read through `registered` as
  any other, which makes its style then.
- A carried style is in front of all the values, so a later value of them wins over it, as it wins over the
  earlier class.
- A sheet entry whose value has a `carry` is merged with what is carried, so it does not have its own shared
  class there.
- A merge of class names whose values carry is not remembered.
- The styles of one list are not given to `carry`: they are in the merged style that `finish` gets.
