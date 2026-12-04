# values.ts

## What it does

The words of a CSS value, for the rules of the package. `splitWords` cuts a value into its top-level
words and the text between them (`SplitValue`); `joinWords` puts them back; `mapWords` replaces each word
and keeps the rest. `isLength` tells a number or a math function from any other word, `isVar` a `var()`, and `negateLength`
gives a length the other sign.

## Why it exists

Every rule that flips a value (four values, radius, shadows, translate, background, cursor, keywords)
reads the same thing: the words of the value, with functions and quoted text whole. One small tokenizer
reads them, so that no rule runs a pattern over the text of CSS, and every rule writes the value back with
its spacing as it was.

## The logic

```mermaid
flowchart TD
  value["value"] --> walk["each character"]
  walk --> sep{"white space, comma or slash, outside parentheses and quotes?"}
  sep -->|yes| gapChar["ends the word being read; part of the gap"]
  sep -->|no| wordChar["starts a word, or continues it"]
  wordChar --> track["a quote opens or closes; a parenthesis changes the depth"]
  gapChar --> walk
  track --> walk
  walk --> done["words, and one more gap than words"]
  done --> join["joinWords: gap, word, gap, ..., gap"]
  num["negateLength(word)"] --> sign{"a sign and a digit, or a digit?"}
  sign -->|"minus"| drop["drop the minus"]
  sign -->|"plus"| minus["a minus in its place"]
  sign -->|"digit, zero"| zero["the word as it is"]
  sign -->|"digit"| add["a minus in front"]
  sign -->|"no number"| wrap["calc(-1 * word)"]
```

## The data

`SplitValue` is `{ words, gaps }` with `gaps.length === words.length + 1` and
`gaps[0] + words[0] + gaps[1] + ... + gaps[n]` equal to the value. A gap holds white space, commas and
slashes; a rule reads a comma in a gap as the end of a layer (shadows, background) and a slash as the
axis of `border-radius`.

## What it guarantees

- `joinWords(splitWords(value))` is `value`, character for character.
- A function (`rgb(1, 2, 3)`, `calc(1px + 2px)`) and a quoted text are one word, whatever they hold.
- `negateLength` keeps the unit and the digits of a number as they were written, and a zero as it is.

## Decisions

- A character loop, not a regular expression: the values are short, and the loop has no backtracking. The state of the scan (the depth of parentheses and the open quote) is a `Scope`, which `moveScope` advances
  and `isSeparatorAt` reads, so the loop in `splitWords` only decides where words and gaps begin.
- A word that is not a number (`var(--x)`) is negated as `calc(-1 * var(--x))`, which is valid CSS for a
  length or a percentage, so a token can be flipped too.
- `isLength` counts numbers and the math functions only: a `var()` may hold a colour as well as a length,
  so it is not read as one. `isVar` names it apart, and a rule that can tell from the rest of the value
  that a `var()` is a length (`shadows.ts`) reads it as one.

## Limits

- An escaped quote (`\"`) inside a quoted text is not read as escaped.
- `isLength` does not check the unit: `3deg` counts as a length.
