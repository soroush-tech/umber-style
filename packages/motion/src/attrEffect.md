# attrEffect.ts

## What it does

`attrEffect(element, inputs)` writes attributes of an element from values: `ariaValuenow` is
`aria-valuenow`, `dataValue` is `data-value`. It is the effect of `createEffect` with `setAttribute` as its
writer, plus a refusal.

## The model

- **The name.** Each capital letter becomes a hyphen and its lower case; a key that is already written
  with hyphens (`'aria-label'`) is left as it is. `ariaValueNow` is therefore `aria-value-now`: write
  `ariaValuenow` for the attribute with that spelling.
- **The refusal.** With hyphens taken out and lower-cased, a key that is `style`, or begins with `on`,
  is a `TypeError` thrown before anything is written (every key is checked first). The engine never writes a
  `style` attribute, and an `on` attribute is code. The check is by prefix on purpose: a legitimate
  attribute named `once` is refused too; write it with `setAttribute` yourself.
- **What is not checked.** URL attributes (`href`, `src`, `srcdoc`) take a value as it is: the caller keeps
  those safe.
- A value is written as `String(value)`; there is no way to remove an attribute.

```mermaid
flowchart TD
  a["attrEffect(element, inputs)"] --> k["for each key: lower-case, hyphens out"]
  k --> r{"style, or begins with on?"}
  r -->|yes| t["TypeError, nothing written"]
  r -->|no| e["the effect: setAttribute(kebab name, String(value))"]
```
