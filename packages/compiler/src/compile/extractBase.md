# compile/extractBase.ts

Gives the static base of one component: its plan, its classes, the animations they use, the CSS variables they read and the text of a CSS file with their rules. Or undefined, when the component has no base.

## How the base is found

The engine splits a component by itself: the styles before the first one that reads a prop make the base class, and the rest make a second class with `cache.cssWith`. This file does not repeat that rule. It runs the engine over a view of its cache in which `cssWith` gives no class, so the class name of an element with no props is the base and nothing else. If the engine changes how it splits, this follows.

A component is run with no props, so a style function that needs one may throw. The guard around each function catches that and reads a prop of the argument (`children`). To the engine the function is then one that reads props, and the base ends there, which is right: it did need its props.

```mermaid
flowchart TD
  styles["the definition of the component, or its _styles"] --> guard["each function guarded"]
  guard --> engine["the engine over a cache with no props class: getClassName({})"]
  engine --> classes{"a name with rules in the cache?"}
  classes -->|no, a style threw| throws["throws what it threw"]
  classes -->|no| none["undefined"]
  classes -->|yes| address{"an address a CSS file would change?"}
  address -->|yes| throws2["throws"]
  address -->|no| base["classes, animations, variables, CSS"]
  base --> plan{"could the browser make another class?"}
  plan -->|"a class name as text, a live value, a theme name or color scheme, a browser effect in a function base, no definition, no stamp"| why["the reason, in place of a plan"]
  plan -->|no| known["the plan: stamp, classes, where the props part starts"]
```

## Invariants

- The CSS is the layer order, the `@keyframes` rules, then the rules of the classes, each text exactly as the cache wrote it.
- Without a plan, a wrong base cannot give a wrong style: a class name is a hash of its rules, so the worst case is a class in the file that no element has, and the run time makes the right one. With a plan it can, so a component that could differ gets none (here, and `environment.ts` for its module).
- The classes of a plan are all in the CSS of the same component. A wrapper that adds only props over a static component has the class of that component too, so one rule may be in two files or twice in one. The two rules are the same, so their order does not matter.

## Decided

- The stamp of a plan is made by `../basePlan.ts`, the one file that the build and the run time share.
- The engine's `splitLeading` says where the props part starts, over the same list, with the same guard.
- A live value (motion's `styleValue`) is named by a count, which is another one in a browser that makes other values first. It is known by `-value-` in the name of its variable; a token named like that costs its component the plan and nothing else.
- A rule under `when(name)` or `whenScheme()` is written from the theme set that a `ThemeProvider` registers, which the build has not and the stamp does not hold. The keys are looked for in the registered style of each class, not in the source, so one that comes from a helper of another module is found too. A `when(theme)` key holds the class of that theme and is the same in every set, so it costs no plan (#349).
- A marked value whose handler has `hasBrowserEffect` does something in the browser when it is made or written there. The browser writes no rule of a class of a CSS file, and with a plan it does not run the functions of the base either, so a base that is a function and holds such a value gets no plan. It is looked for in the registered style of each class, nested blocks and the class of a wrapped component included. An object base keeps its plan: its module makes the value in the browser. The base counts as a function when any of the styles in front of the props part is one, also when the value came from an object next to it.
- The layer order is in each file: the file that loads first must fix the order of the layers, and which one that is depends on the page.
- A relative or root address in `url()` or `image-set()` stays at run time. In a CSS file it is relative to the file, and Vite would rewrite it, so the rule would not be the one that its class name is the hash of.
