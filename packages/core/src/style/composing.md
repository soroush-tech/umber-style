# composing.ts

## What it does

Reads the composing values of a style (`markValue` with a `carry` or a `finish`, `markedValue.md`):
`findComposing` collects them, `searchStyle` does so for a merged style once any was made, `finishStyle`
gives the style that is compiled for it, and `readCompositionKey` gives what they add to the hash of a class
name. The class maker searches a merged style once and gives the answer to both.

## Why it exists

A marked value is seen by its handler one declaration at a time, so it cannot join with a value that
another style of the same element wrote. A composing value sees whole styles: what the merged style holds
when the class is made (`finish`), and what the classes under it hold (`carry`, `../cache/carryStyles.md`).
The core knows nothing of what a value composes.

## The logic

```mermaid
flowchart TD
  merged["a merged style"] --> used{"was a composing value ever made?"}
  used -->|no| same["the style as it is, no key: nothing is searched"]
  used -->|yes| find["findComposing: the top level of the style and of its web part, in order"]
  find --> finish["finishStyle: each finish on what the one before gave"]
  find --> key["readCompositionKey: the mark and values of each"]
  finish --> rules["the class maker compiles this"]
  key --> name["and hashes this into the class name"]
  merged --> registered["registered as it is, with its marks"]
```

## The data

- `composing.isUsed` (`markedValue.ts`): one flag for every copy of the core
  (`core.composing@1`), set when the first composing value is made. It is the whole cost for a program
  with none.
- A composing value keeps its mark and values as text under a symbol key, made once.

## What it guarantees

- A composing value is one at the top level of a style object (its `web` part is merged into it, so that
  counts). Nested blocks are not searched: a value there is an ordinary marked value, which nothing carries
  or finishes, and with the development checks it is reported (`../cache/findInvalidValues.md`). The search is
  one pass over the keys of a style, so that a program with one composing value costs every other component
  next to nothing. A helper that writes into nested blocks does it from its `finish` and `carry`, which get
  whole styles.
- The merged style is what the cache registers, so a class read back later composes again. What `finish`
  gives is compiled, checked by the development checks, and written as the styles of a sheet entry.
- A class with a composing value and a class of a plain style with the same rules are two classes: the
  cache registers one style for a name, and without this the later of the two would decide what the name is
  read back as.
- Each value's `finish` is called, also two values of one function, in the order of the keys, and is
  given the whole merged style.

## Limits

- Classes alone are composed: the styles of `Global`, `globalStyles` and `keyframes` are not finished.
- Two values of one mark and the same values must compose the same way: the memo of contents and the class
  name know them by those alone.
- React Native compiles no class: its binding neither carries nor finishes.
