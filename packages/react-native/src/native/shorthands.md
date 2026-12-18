# shorthands.ts

## What it does

Gives React Native the web's rule for a shorthand: the later key wins, and a shorthand covers its
longhands. It holds `COVERS`, a map from a shorthand to the keys it sets, and three functions that use it:
`assignInOrder` (an `Object.assign` that respects it), `dropCoveredKeys` (settles one object in place) and
`dropCovered` (settles a list of styles, copying only what conflicts).

## Why it exists

On the web `margin-left: 8px` before `margin: 0` loses, and after it wins: the cascade reads the rules in
order. React Native resolves a style object with its own rule, where `marginLeft` beats `margin` whatever the
order, so one source gave two answers (issue 211). The web cannot be changed without rewriting every rule,
so the native side follows it: the binding removes a key that a later one covers before the platform sees it.

## The logic

```mermaid
flowchart TD
  src["style parts and lists"] --> where{"where do they meet?"}
  where -->|"parts of one style, css()"| aio["assignInOrder: each source key removes the keys it covers from the target, and is written at the end"]
  where -->|"keys of one object"| dck["dropCoveredKeys: walking forward, a key removes the earlier keys it covers"]
  where -->|"finished list of styled, apply()"| dc["dropCovered: walking from the end, collect what later entries cover"]
  dc --> hit{"does an earlier entry hold a covered key?"}
  hit -->|"no"| same["the same list, nothing copied"]
  hit -->|"yes"| copy["that entry is copied without those keys; the others stay the same objects"]
```

## The data

`COVERS` is a `Map` (a plain object would answer for `constructor` and the like), built once. Each value is
the keys the shorthand sets, never the shorthand itself.

- `margin` and `padding`: the axes (`Horizontal`, `Vertical`, `Inline`, `Block`), every side (`Top`, `Right`,
  `Bottom`, `Left`, `Start`, `End`) and the logical forms (`InlineStart`, `BlockEnd`, ...). The two names of
  one axis (`marginHorizontal`, `marginInline`) cover each other, since the later sets both sides.
- `inset`: `top`, `bottom`, `left`, `right`, `start`, `end`, and the block and inline forms.
- `borderWidth`, `borderColor`: each side, `Start` and `End` included; `borderColor` also the block colors.
- `borderRadius`: the four physical corners and the four logical ones.
- `gap`: `rowGap` and `columnGap`.

## What it guarantees

- A key that is written after the shorthand that covers it stays; one written before is gone.
- `dropCovered` returns its argument when nothing conflicts, and copies only the entries that lose a key;
  the other entries are the same objects. It never changes an entry it was given.
- An entry that is not a plain object (a number, an array, `null`, a string) is left as it is and its keys
  are not read.
- A copy that lost a key covers what it still holds, so a chain (`marginLeft`, `marginHorizontal`, `margin`)
  settles to the last one.

## Decisions

- `flex` is not here: React Native's `flex` is not the CSS one, and its longhands are not what it sets.
- `marginLeft` against `marginStart` (a physical key against its logical one) is not decided: it needs the
  direction, which the platform knows. `marginHorizontal` and `marginInline` do cover both, since they set
  both sides whatever the direction.
- The pass is on the finished list, in `finishList` of `styled.ts` (so the `style` prop, function styles and
  states are all in it) and in `apply()`, and not on each style: a conflict is between entries, and the
  fixed styles are registered once with the platform and must stay as they are. Rejected: rewriting
  the registered styles.
- No new public name: the functions are internal to the binding.

## Limits

- A list that the app gives to a plain `View` is not settled: nothing of the binding runs there.
- The keys of a part that is a media block are settled where the block is merged, not across two blocks
  that do not both apply.
