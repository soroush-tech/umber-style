# index.ts

## What it does

The entry of `@umber-style/motion`, the package for animation. It depends on `@umber-style/core` alone
and knows no framework, so one source serves plain JavaScript, React, Vue and React Native.

For now it holds one value, `hold`, the easing that needs no maths: `steps(1, end)`. The rest of the
package (the other easing kinds, motion tokens, keyframes, animations, transitions, timelines and
triggers) is added by the tasks of the epic #150.

## The model of an easing value

An easing is a CSS string: the value of `animation-timing-function` or `transition-timing-function`
as written. It is not an object and not a function, so it goes into a style as it is, the cache
writes it into a rule unchanged, and a test compares it as text. `hold` is the first such value;
the others are built by functions that return a string of the same kind.

## Why it exists

A style that animates needs values a browser reads. Keeping them as strings, with a name and a
type, means no runtime step turns a description into CSS and nothing is lost between the author
and the rule.

## The logic

```mermaid
flowchart LR
  hold["hold = 'steps(1, end)'"] --> value["the value of a timing-function property"]
  value --> cache["the class cache writes the declaration as it is"]
  cache --> rule["a CSS rule"]
```
