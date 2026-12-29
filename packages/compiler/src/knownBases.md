# knownBases.ts

Gives a component its base class from the plan of the build, where that plan holds. `createKnownBases()` returns `mark`, which tells a cache what the CSS files hold, `link`, which tells it which classes a component brings the file of, and `find`, which is `findBase` of the plugin (`CachePlugin` of the core). `runtime.ts` makes one for the page.

## Why it exists

A component with a base class has to merge, compile and hash that base once, only to learn its name. When a CSS file holds the rules already, the name is all that is needed, and the build knows it. A name given from outside is no longer checked by the hash, so everything here is about when it may be believed.

## The model

The plan (`basePlan.md`) is among the options of the component, under the symbol `PLAN`. The engine asks once for a component and a theme view, and never with the development checks on.

```mermaid
flowchart TD
  ask["find(request)"] --> plan{"a plan in the options, and a cache that was marked or linked?"}
  plan -->|no| pass["undefined: the engine makes the base"]
  plan -->|yes| stamp{"the stamp is that of this cache, and of this view when the base reads the theme?"}
  stamp -->|no| pass
  stamp -->|yes| told{"do the CSS files hold every class of leading?"}
  told -->|no| pass
  told -->|yes| use["the classes are the answer; each is registered with a style that is made later"]
  use --> read{"something reads the style"}
  read -->|"a merge, live values"| later["the class is made by the engine: its real style is registered, no rule is written"]
```

- **What is known of a cache** is in a `WeakMap` by `cache.registered`, the one object that every view of a cache shares: the engine works over a view of the cache that `connect` was given. It holds the classes of the CSS files and the stamps. A cache of a `CacheProvider` was never marked, and writes its base as without the plugin.
- **The stamps** are made once: one for the bases that read no theme, and one for each view. A base with a function holds for the views with the contents of the base one (`readBaseRefs` of the request), which is every view whose values differ only in tokens that are variables.
- **The style of a class** is a proxy of an empty object in `registered`. The first read, in any way, takes it out, makes the class as the engine does without a plan, and fills it. Every reader of `registered` works unchanged, and a page where nobody asks pays nothing.

## `mark` and `link`

`mark` says that the file is there: the class is written as far as the cache knows (`insertOnce`), so nothing writes its rule. `link` says only that a component with a plan brings the file with it. It notes the class for `find` and does not mark it, so that anything else with the same class still writes the rule, as its page may not link the file. A server of an app whose modules import their own CSS files uses `link` (`runtime.md`).

## Decided

- `registerLater` has the engine make the class (`makeBase`, `makeInherited`) and does not merge by itself: a base may be an entry of a sheet or a list, which the engine knows how to read.
- When the styles make another class than the plan says, the class of the plan stays registered with the style they gave. The build is what must prevent this (`compile/environment.md`).
- `PLAN` is a symbol: the options are copied with it, and no code that lists their names meets it. It is `Symbol.for`, one for every copy of this file: server and client components of Next.js load a copy of the run time each, over one engine that one of them configured, so a plan that one copy writes has to be found by the other.
- The tests that render components with a plan are in `compiledComponents.test.tsx`.
