# propEffect.ts

## What it does

`propEffect(target, inputs)` writes properties of any object from values: a text node's `textContent`, the
fields of a canvas or a game object. It is the effect of `createEffect` with an assignment as its writer.

## The model

- **Typed keys.** `inputs` may only have keys of the target, each a number, text or a value, so a typo is
  a type error.
- **The refusal.** `style` (assigning it to an element writes a `style` attribute) and `__proto__` (it
  would change the prototype, not a property) are a `TypeError`, thrown before anything is written.
- **Not checked.** `innerHTML` and the like take what they are given.

```mermaid
flowchart TD
  p["propEffect(target, inputs)"] --> r{"a key is style or __proto__?"}
  r -->|yes| t["TypeError, nothing written"]
  r -->|no| e["the effect: target[key] = value"]
```
