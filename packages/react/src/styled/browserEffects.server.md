# browserEffects.server.ts

Build: server.

## What it does

`createEffectFinder(cache, styles)` makes, for one styled component, the function that says which browser
effects the element of a render has: the `browserEffect` of each marked value in its styles
(`markValue` of the core). `styled.server.ts` renders each after the element.

## Why it exists

A server component runs no code in the browser. A value whose handler does something there, such as an
enter animation that waits for an observer, gives a client component for the server to render
([#394](https://github.com/soroush-tech/umber-style/issues/394)). The binding knows nothing of what it does.

## The model

Two places hold a value:

- **The style list of the component** (`styler.styles`), searched once, on the first render: objects,
  nested blocks and conditions, lists, sheet entries, and class names given as styles.
- **The class of a render**, searched where the list is not all of it: a style function, `mapProps`, the
  `style` prop or `className`. Each class is searched once, by its name: the name is made of the
  contents, while the cache registers a new object for it at each render.

The answer for a whole class string is remembered, up to `REMEMBERED_LIMIT` strings, so a render whose
class was seen before is one lookup. At the limit the strings and the classes are forgotten together, so
neither grows with the life of a server. A class gets its rules before the element that has it renders.

A registered class is read only where `cache.getRules` has its rules. A base that a build compiled is
registered with a style that is made when something first reads it, and reading it would write on the
server a rule that the CSS file holds. Its values are in the list.

```mermaid
flowchart TD
  render["a render"] --> listed{"list searched?"}
  listed -->|no| search["search the list once"]
  listed -->|yes| more
  search --> more{"function, mapProps, style or className?"}
  more -->|no| out["the effects of the list"]
  more -->|yes| each["each class of the render"]
  each --> rules{"rules written here?"}
  rules -->|no| skip["not read"]
  rules -->|yes| found["its registered style, searched once"]
  found --> out2["list and classes"]
```

## Limits

- Only `styled` asks. A plain element given a class in a server file, `useStyle` and global styles have no
  effect rendered.
