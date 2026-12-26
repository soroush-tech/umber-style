# compile/extractBase.ts

Gives the static base of one component: its classes, the animations they use, the CSS variables they read and the text of a CSS file with their rules. Or undefined, when the component has no base.

## How the base is found

The engine splits a component by itself: the styles before the first one that reads a prop make the base class, and the rest make a second class with `cache.cssWith`. This file does not repeat that rule. It runs the engine over a view of its cache in which `cssWith` gives no class, so the class name of an element with no props is the base and nothing else. If the engine changes how it splits, this follows.

A component is run with no props, so a style function that needs one may throw. The guard around each function catches that and reads a prop of the argument (`children`). To the engine the function is then one that reads props, and the base ends there, which is right: it did need its props.

```mermaid
flowchart TD
  styles["_styles of the component"] --> guard["each function guarded"]
  guard --> engine["the engine over a cache with no props class: getClassName({})"]
  engine --> classes{"a name with rules in the cache?"}
  classes -->|no, a style threw| throws["throws what it threw"]
  classes -->|no| none["undefined"]
  classes -->|yes| address{"an address a CSS file would change?"}
  address -->|yes| throws2["throws"]
  address -->|no| base["classes, animations, variables, CSS"]
```

## Invariants

- The CSS is the layer order, the `@keyframes` rules, then the rules of the classes, each text exactly as the cache wrote it.
- A wrong base cannot give a wrong style. A class name is a hash of its rules, so the worst case is a class in the file that no element has, and the run time makes the right one.

## Decided

- The layer order is in each file: the file that loads first must fix the order of the layers, and which one that is depends on the page.
- A relative or root address in `url()` or `image-set()` stays at run time. In a CSS file it is relative to the file, and Vite would rewrite it, so the rule would not be the one that its class name is the hash of.
