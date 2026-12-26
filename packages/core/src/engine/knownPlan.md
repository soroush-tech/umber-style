# knownPlan.ts

What a build tells a styled component about itself, so that the browser does not work it out: the plan (`KnownPlan`), the check that it holds here (`createPlanStamp`, `isCompiled`), and the class whose style is made later (`registerLater`). `@umber-style/vite-react` is the build that gives plans; `engineStyler.ts` uses them.

## Why it exists

A component with a base class has to merge, compile and hash that base once, only to learn its name. When a CSS file holds the rules already, the name is all that is needed, and the build knows it. A name given from outside is no longer checked by the hash, so everything here is about when it may be believed.

## The model

A plan is three values: `leading`, the classes in front of the props class (the base last; before it the class of a static component it wraps, see `createBase` in `engineStyler.md`), `propsFrom`, where the styles that read props start in the full style list, and `stamp`.

```mermaid
flowchart TD
  plan["a component with a plan"] --> checks{"development checks on?"}
  checks -->|yes| make["no plan: the styler makes its own"]
  checks -->|no| stamp{"the stamp is that of this engine, and of this view when the base reads the theme?"}
  stamp -->|no| make
  stamp -->|yes| told{"was this cache told that CSS files hold every class of leading?"}
  told -->|no| make
  told -->|yes| use["the plan is used; each class is registered with a style that is made later"]
  use --> read{"something reads the style"}
  read -->|"a merge, live values"| later["the class is made as without a plan: its real style is registered, no rule is written"]
```

- **The stamp** is a hash of the fingerprint of the cache. For a base with a function it also covers the references of the base theme as JSON, which hold the real value of what is no variable (a breakpoint). So another theme or option in the browser than in the build gives another stamp. A theme that cannot be written as text has none. JSON leaves functions out: a theme whose function differs between the two is not noticed.
- **The caches** that were told of the files are in a `WeakMap` by `cache.registered`, the one object that every view of a cache shares (`withStyleOptions`, `withPlugins`). It is not a member of `Cache`, so the public type has nothing for it. A cache of a `CacheProvider` was never told, and writes its base as before.
- **The style of a class** is a proxy of an empty object in `registered`. The first read, in any way, takes it out, makes the class as the engine does without a plan, and fills it. Every reader of `registered` works unchanged, and a page where nobody asks pays nothing.

## Decided

- `PlannedOptions` is not part of `StylerOptions`: an app has no such option, and its type is in the internal entry only.
- `registerLater` calls the cache for the style and does not merge by itself: a base may be an entry of a sheet or a list, which the cache knows how to read.
- When the styles make another class than the plan says, the class of the plan stays registered with the style they gave. The build is what must prevent this (`packages/vite-react/src/compile/environment.md`).
