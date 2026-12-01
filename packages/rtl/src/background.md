# background.ts

## What it does

`flipBackgroundPosition(value)` writes a `background-position` or `background-position-x` value for the
other side, each layer of the list on its own: `left` and `right` swap, and in a layer of one or two words
the first word, when it is a percentage, is measured from the other side (`30%` is `70%`).

## Why it exists

A percentage of `background-position` places the same point of the image on the same point of the box,
counted from the left; counted from the right it is 100 less. A keyword with an offset (`right 15%`)
counts the offset from that keyword's side, so swapping the keyword mirrors it.

## The logic

```mermaid
flowchart TD
  value["value"] --> split["splitWords (values.ts)"]
  split --> sides["every word: left and right swap"]
  sides --> layers["the layers: the words between commas (a last !important left out)"]
  layers --> size{"one or two words in the layer?"}
  size -->|yes| first["the first word: a percentage is 100 minus it, with as many decimals"]
  size -->|no| keep["three or four words: the keywords carry the offsets"]
  first --> join["joinWords: the gaps as they were"]
  keep --> join
```

## What it guarantees

- A length (`12px 40%`), a vertical percentage (`center 30%`) and a percentage inside a function
  (`calc(25% + 4px)`) stay.
- A percentage keeps the number of its decimals (`0.250%` is `99.750%`).

## Decisions

- Only `background-position` and `background-position-x` are read, not the `background` shorthand: in it
  a percentage may be a size after `/` or a stop of a gradient, and the words of the shorthand cannot be
  told apart by their position.

## Limits

- `background-position-y` and the `background` shorthand are not flipped.
- A position held in a `var()` is one word, and is not flipped.
