# compile/transformModule.ts

What both build tools do with one module: find the exports that have a static base, and put the plan of the build around what makes each. `plugin.ts` (Vite) and `compileApp.ts` (a bundler with no plugins) differ in what they write around that: CSS files, the registration and the source map.

```mermaid
flowchart TD
  find["findBases(id)"] --> run{"the module runs in Node?"}
  run -->|no| told["reported; none"]
  run -->|yes| each["each export that is a styled component: its base"]
  each -->|"throws"| one["reported; that export alone stays at run time"]
  each -->|"no static styles"| none["left out"]
  each --> plans["writePlans"]
  plans --> can{"a plan, a const of its module, and nothing read of where it runs or of a CSS file?"}
  can -->|no| noted["noted with why: unplanned"]
  can -->|yes| around["withPlan around the value, once for a component with two names"]
```

## The plans

`writePlans` puts `withPlan(...)` around what makes each component (`findComponent.ts`), so that the browser gets the class with the component. A component stays without one when `extractBase.ts` gives a reason, when its declaration is not a `const`, or when its module, or one it imports, reads where it runs, or when its styles use a value of a CSS file (`environment.ts`). Those are not warnings: nothing is wrong with them, they only are as fast as before. `describeUnplanned` is the one line about them.

Both calls are marked as pure, `withPlan` always and the call inside only when it is the binding's own `styled`. A bundler keeps a call it knows nothing about, so before this an unused component stayed in the JavaScript although its CSS was left out. A plan needs no placeholder: when the component is not rendered the plan goes with it, and when its CSS is in no file the class is not registered and the engine does not believe the plan.

`STYLED_CALL` is the plain test that makes a module a candidate: a false match costs a run in Node and finds no component, and a missed one stays at run time, which works.
