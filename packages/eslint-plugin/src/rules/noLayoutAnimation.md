# noLayoutAnimation.ts

## What it does

`no-layout-animation` reports an animation or a transition of a property that changes layout: `top`, `left`,
`right`, `bottom`, `inset` and `inset-*`, `width`, `height`, `min-*`, `max-*`, `margin` and `margin-*`,
`padding` and `padding-*`, in camelCase or kebab-case. The browser lays out and paints every frame, and marks
the accessibility tree changed. Animate `transform` (`translate`, `scale`) instead. In `recommended` and
`strict`, and in the oxlint preset. No fix: a layout animation and its `transform` form are not the same
motion in every case.

## Where it looks

- **`keyframes`** from UmberStyle: the object form (each step's properties), the array of blocks (each
  block's properties), a function of the theme with an expression body, a `const` of the file that holds
  the steps, and the template form (every `prop:` of the text, reported at its place in the text).
- **`transition({ property })`** of `@umber-style/motion`: the words of `property` (a list is read).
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
  layout -->|yes| report["report once for each place"]
```

## What it does not flag

- `all`, which is the default of `transition()`: it animates what changes, and a rule that guessed which
  properties change would guess wrong. A layout property named in it is flagged when it is named.
- `animation()` of motion: it takes the name of keyframes, which is checked where `keyframes` is called.
- A property that is only set (`{ top: 0 }` in a style), a name from an expression, a custom property.
- A keyframes object that is a `let`, from another file, or from a function with a block body.
