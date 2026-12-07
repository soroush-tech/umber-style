# animate.ts

## What it does

The public `animate()`: one function for a value, an element and a sequence. It holds only the
overloads and the choice between a sequence (an array) and one target; the work is in `animateSequence.ts`,
`animateTarget.ts`, `animateValue.ts` and `animateElement.ts`, and the types in `animateOptions.ts`.

## The model

- **One name, three shapes.** `animate(value, to, options)` drives a `StyleValue` on the frame loop;
  `animate(element, keyframes, options)` runs the browser's animation; `animate(sequence, options?)`
  composes them. The result is the same controls for all.
- **Declarative first.** Where CSS can say it, the class says it (`animation`, `transition`); `animate`
  is for what a class cannot: a value that JavaScript steers, a play/pause/seek control, a sequence across
  targets. It writes no `style` attribute and never commits styles.
- **Rejected:** a thenable result (no `then`), and a callback form that takes a plain function to call each
  frame (a value is what a style reads, and a function would write what nothing reads).

```mermaid
flowchart TD
  entry["animate(first, second, third)"] --> arr{"first is an array?"}
  arr -->|yes| seq["animateSequence"]
  arr -->|no| tgt["animateTarget"]
```
