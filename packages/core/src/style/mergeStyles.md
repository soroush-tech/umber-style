# mergeStyles.ts

## What it does

Declares `StyleObject` and `StyleValue`, the shape of a style the serializer reads, and merges style
objects: `mergeStyles(styles)` merges left to right; a later key wins and moves to the end, except a nested block, which
keeps the place where it first appeared; nested objects merge the same way. A value that is an object but not a nested style (an `alpha()` result, a marked value of
`markedValue.ts`, a live value of `useStyleValue`) is a value: it is replaced, never merged into. `joinLabels(earlier, label)` joins two labels, and `readLabel(style)` reads the `label`
key of a style.

## Why it exists

A class is made from several styles (a component's, an override, what a parent gives), and what the class
says must be the merge of them all. The merge is the stage before the compile: the compiler reads one
object. It is also where a label is kept: each style that has one adds to the label of the merged style.

## The logic

```mermaid
flowchart TD
  merge["mergeStyles(styles)"] --> each["for each style"]
  each --> parts["resolveWebParts: a web part is merged over the rest, a native part is dropped"]
  parts --> keys["for each key"]
  keys --> nothing{"undefined, null or false?"}
  nothing -->|yes| keys
  nothing -->|no| earlier{"an earlier value?"}
  earlier -->|yes| block{"an object on both sides?"}
  block -->|yes| set
  block -->|no| del["delete it, so the key moves to the end"]
  earlier -->|no| set
  del --> set["mergeValue: two labels are joined, two objects merged, else the value"]
```

## The data

`StyleObject` maps a key to a `StyleValue`: string, number, `AlphaColor`, a live value, nothing, a list, or a nested
`StyleObject`. `joinLabels('Typography', 'Link')` is `Typography-Link`; a label already a whole run of the
earlier one (as `-`-separated parts) is not written again, and an empty one adds nothing.

## What it guarantees

- `mergeStyles` does not change its inputs, and a key whose value declares nothing (`undefined`, `null`,
  `false`) leaves an earlier value as it is: a parser that returns `{ width: undefined }` for a prop it was
  not given does not erase the width of a style before it.
- Labels are not replaced: each is joined after the labels before it, so the merged style names every style
  that has one, in order.

## Decisions

- A nested block (an object under the key on both sides: an at-rule or a selector) written again keeps its
  first place, and the later one is merged into it (issue 146). The order of at-rules is the order of the CSS,
  so moving a narrow `@media` block behind a wider one made the narrow one win on a wide screen. A
  declaration still moves to the end, so it wins over a shorthand written before it. A value that is not an
  object on both sides (a block replaced by a plain value) moves to the end, as before.

- Only a key that is there moves to the end: a `delete` of a key that is not there changes nothing, and is
  slow.
- Rejected (issue 77): moving a key to the end without `delete`, by keeping the order of the writes and
  writing the merged object once in its final order. On the design system's every-component page 52 of the
  393 merges of a render move a key (167 moves); the page took the same time with it and without it (fastest
  render 3.97 against 3.91 ms, and 3.97 against 3.97 ms with no guard for a key `__proto__`), and the gate
  allocated more (a hit of the same style 217 B against 162 B). The `delete` stays.

- The order that `mergeStyles` keeps is the order of the names. The width blocks of the merged style are put in the order the widest wins later, when the class is compiled (`breakpointOrder.ts`, issue 161), not here.

## Limits

- A state key is not translated here: a style with both `@state pressed` and `&:active` keeps two keys
  (`serialize.md`).
