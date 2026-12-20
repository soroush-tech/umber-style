# preferStyleValue.ts

## What it does

`prefer-style-value` reports a property of an object given to the `style` prop of a styled component when
its value comes from props or state: `<Bar style={{ width: props.width }} />`. Each value makes a class of its
own; `useStyleValue` writes the class once and changes a CSS variable. In `strict` only: a plain object in
`style` is the documented default way to give a value, and it is the right one for a value that changes
rarely.

## The reliable subset

- **The element** is a name of the file that holds a styled component: a `const` whose value is
  `styled(...)(...)`, `styled.x(...)` or a template of them, from UmberStyle (`isStyledResult`). A plain
  element's `style` is React's own, and a component of another file may be anything: neither is read.
- **The style** is an object literal in the attribute. A name, a call or a spread is not read.
- **The value** is dynamic when it is a name declared inside a function (a parameter, a destructured prop,
  a `useState` value, a variable of the component) read plainly, as a member (`props.width`), inside a
  template literal or in a sum. A name of the module, an import, a literal, a function, a call and a value
  of `useStyleValue` are not.

```mermaid
flowchart TD
  el["JSX element"] --> styled{"name is a const holding a styled component?"}
  styled -->|no| skip["skipped"]
  styled -->|yes| prop{"style attribute with an object literal?"}
  prop -->|no| skip
  prop -->|yes| each["each property value"]
  each --> dyn{"name declared in a function, not a literal, function or useStyleValue?"}
  dyn -->|yes| report["report the property"]
  dyn -->|no| skip
```

## Decisions

- **No false positive on constants** is the aim: a module constant, an import, `const size = 4` in the
  component and a function never report. The cost is that a name the tree cannot place (a `let` of an
  outer function, a value from a call) is judged as a variable of a function.
- The message names the property and says the use is for a number or a percentage, because that is what
  `useStyleValue` takes.
- No fix: the hook, its unit and the setter are the author's.
