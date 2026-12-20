# noLiveValueOnPlainElement.ts

## What it does

`no-live-value-on-plain-element` reports a value of `useStyleValue` that is read inside `apply(...)`, or
inside a `css(...)` that is the `className` of a plain (lowercase) element. The engine writes a live value
on the elements of styled components, through the CSSOM, about 0.005 ms a write. Where it cannot see the
element it keeps the value in a rule on `:root` in step, and each change makes the browser recheck every
element (6.6 ms on a page of 12,000 elements; `docs/writing-styles.md`, GitHub #233). The report is at the
read of the value. In `recommended` and `strict`, and in the oxlint preset.

## What is tracked

The first element of `const [w, setW] = useStyleValue(...)`, or the name of `const w = useStyleValue(...)`,
from UmberStyle: a variable of the scope, found by the scope each time an identifier is read. A key of an
object (`{ w: 1 }`), a member (`a.w`) and a shadowing name are not reads of it.

```mermaid
flowchart TD
  decl["const [w] = useStyleValue(...)"] --> track["the variable is live"]
  read["an identifier"] --> live{"a live variable? not a key or a member?"}
  live -->|no| skip["skipped"]
  live -->|yes| up["climb the calls around it"]
  up --> kind{"apply(...), or css(...) in the className of a lowercase element?"}
  kind -->|yes| report["report the read"]
  kind -->|no| up
```

## What it does not flag

- A value in the `style` of a styled component, in a `css()` given there, or in a `css()` kept in a variable
  or given to a component: the engine reads those (`docs/writing-styles.md`), and a variable is not followed.
- `<div style={{ width: w }}>`: the style of a plain element is React's own, and what that does with a
  live reference is #245's documented limit, not a use of `css()` or `apply()`.
- A `useStyleValue` of another package, a value from `useState`, and the `style` of a plain element.

## Decisions

- `apply` is always a plain element (it returns `{ className }`), so a live value in it is always reported.
- `css` is judged by where it lands. Only the `className` of a lowercase element is certain; a `css()` in a
  variable could end in either place, so it is left alone.
