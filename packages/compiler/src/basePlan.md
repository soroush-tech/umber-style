# basePlan.ts

What the build and the run time must agree on: the shape of a plan (`BasePlan`), whether a base reads the theme (`isBaseThemed`) and the stamp (`createPlanStamp`). `compile/extractBase.ts` writes a plan with it, in Node; `knownBases.ts` checks one with it, in a browser. It is a file of its own so that both use one function, and so that the run time imports nothing of `compile/`.

## The model

A plan is three values: `leading`, the classes in front of the props class (the base last; before it the class of a static component it wraps), `propsFrom`, where the styles that read props start in the full style list, and `stamp`.

```mermaid
flowchart LR
  cache["the fingerprint of the cache"] --> hash["a hash: the stamp"]
  themed{"a style in front of propsFrom is a function?"} -->|yes| refs["the references of the base theme, as JSON"] --> hash
  themed -->|no| plain["nothing of the theme"] --> hash
```

The fingerprint holds the options of the cache. The references hold the real value of what is no variable (a breakpoint), so another theme or option in the browser than in the build gives another stamp.

## Limits

- A theme that cannot be written as text has no stamp, so its components have no plan.
- JSON leaves functions out: a theme whose function differs between the two is not noticed.
