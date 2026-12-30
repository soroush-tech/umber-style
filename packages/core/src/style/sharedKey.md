# sharedKey.ts

## What it does

Types only: the keys of a shared style. `SharedKey` is every key that a web style and a React Native style both
have, and `SharedAutoLengthKey` and `SharedLengthKey` split the length keys among them in two. It has no
run-time code.

## Why it exists

The lists are written out, not derived from React Native's types, so that a program without `react-native`
knows them (#197). They are long, so they sit in a file of their own, which keeps `sharedStyle.ts` under the
size limit of the source layout. `sharedStyle.ts` reads them to build the value of each key.

## The logic

```mermaid
flowchart TD
  key["SharedKey: all the shared keys"] --> sharedStyle["sharedStyle.ts: SharedProperties"]
  auto["SharedAutoLengthKey: lengths that take 'auto'"] --> sharedStyle
  len["SharedLengthKey: lengths with no 'auto'"] --> sharedStyle
  sharedStyle --> strict{"isStrict?"}
  strict -->|"yes"| narrow["a length key takes a number and a percentage, plus 'auto' for the first list"]
  strict -->|"no"| both["what both platforms take"]
```

## The data

- `SharedAutoLengthKey` is the sizes (`width`, `height`, `minWidth`, `minHeight`), the insets, the margins in
  every side, axis and logical form, and `flexBasis`: the keys where both platforms take `'auto'`.
- `SharedLengthKey` is `maxWidth`, `maxHeight`, the paddings, `gap`, `rowGap`, `columnGap` and the radii of
  every corner: lengths with no `'auto'`.
- A key that React Native types as a number only (`borderWidth`, `fontSize`, `lineHeight`, `letterSpacing`,
  `outlineWidth`) is in neither list: it is a number in both modes.

## What it guarantees

- Both length lists are members of `SharedKey`, and they share no key.
- `packages/react-hybrid/src/sharedStyleDrift.test.ts` checks that together they are exactly the shared keys
  that the installed React Native types as a number and some text, less the time and ratio keys.

## Decisions

- Two lists, because `'auto'` is not a length of every key (padding, gap and the radii have none).
- Exported from the core, so the drift test and a design system can name them.

## Limits

- A key a newer React Native adds is not in a list until it is added here; the drift test sees it.
