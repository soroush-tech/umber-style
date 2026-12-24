# noLayoutAnimation.ts

## What it does

`no-layout-animation` reports an animation or a transition of a property that changes layout: `top`, `left`,
`right`, `bottom`, `inset` and `inset-*`, `width`, `height`, `min-*`, `max-*`, `margin` and `margin-*`,
`padding` and `padding-*`, in camelCase or kebab-case. The browser lays out and paints every frame, and marks
the accessibility tree changed. Animate `transform` (`translate`, `scale`) instead. A size that pushes
content, which no `transform` changes, has a pattern of its own: a transition of the parent's grid tracks
(`grid-template-columns`, `grid-template-rows` from `0fr` to `1fr`). Grid properties are not in the list, so it
is not reported, and the web message names it (#293); React Native has no grid, so its message does not. In `recommended` and
`strict`, and in the oxlint preset. No fix: a layout animation and its `transform` form are not the same
motion in every case.

## Where it looks

- **`keyframes`** from UmberStyle: the object form (each step's properties), the array of blocks (each
  block's properties), a function of the theme with an expression body, a `const` of the file that holds
  the steps, and the template form (every `prop:` of the text, reported at its place in the text).
- **`transition({ property })`** of `@umber-style/motion`: the words of `property` (a list is read), unless
  its `duration` is zero.
- **A `transition` or `transitionProperty` key** of a style given to `styled`, `css` or `StyleSheet.create`
  (nested selectors, arrays and a function of props included), and the `transition` and
  `transition-property` declarations of a `styled` or `css` template: every word of the value that is a
  layout property.

```mermaid
flowchart TD
  callNode["call or tagged template"] --> which{"which function?"}
  which -->|keyframes| steps["steps: object, blocks, function, const, template"]
  which -->|transition| prop["the property option"]
  which -->|"styled, css, StyleSheet.create"| styleNode["transition keys and declarations, at any depth"]
  steps --> layout{"a layout property?"}
  prop --> words["words of the text"]
  styleNode --> words
  words --> layout
  layout -->|yes| allowed{"in the allow option?"}
  allowed -->|no| report["report once for each place"]
  allowed -->|yes| none["nothing"]
```

A transition with a zero duration (below) is dropped before the words reach the test.

## Options and variants (#261)

- **`allow`**: a list of properties, camelCase or kebab-case (both are matched, as kebab-case). An exact
  match: `margin` does not allow `margin-left`. The way out for a layout transition that neither a
  `transform` nor the grid tracks can do, instead of a disable comment.
- **Zero duration**: a transition that lasts nothing animates nothing. `duration: 0`, `'0s'` or `'0ms'` in
  `transition()`; a `transitionDuration` of zeros in the same style object (every entry of a list) drops
  the `transition` and `transitionProperty` keys of that object; in `transition` text each entry (split on
  the commas outside parentheses) takes its first time token, and a zero one drops that entry's words.
  A duration from an expression is not read, so it does not excuse anything. `transitionDuration` is
  read in objects only, not in templates.
- **React Native files**: a file whose `context.filename` has a `.native.` part gets the message that names
  React Native's cost (a layout pass on every frame); other files keep the web message. The test is the
  name of the file and nothing else.
- **A property built by an expression is not seen** (it is a limit of the whole rule), so a web and a
  native copy of one component can be reported differently when one writes the property plainly and the
  other builds it. This is documented in `docs/linting.md`.

## What it does not flag

- `all`, which is the default of `transition()`: it animates what changes, and a rule that guessed which
  properties change would guess wrong. A layout property named in it is flagged when it is named.
- `animation()` of motion: it takes the name of keyframes, which is checked where `keyframes` is called.
- A property that is only set (`{ top: 0 }` in a style), a name from an expression, a custom property.
- A keyframes object that is a `let`, from another file, or from a function with a block body.
