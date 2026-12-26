# runtime.ts

The entry that is in the app: `compiled()`, which goes in `configure({ plugins })`, and `registerLinked` and `withPlan`, which only the generated code calls. It holds no logic: the three and the type `CachePlugin` are those of `@umber-style/compiler/runtime`, and `packages/compiler/src/runtime.md` has the model.

It gives `registerLinked` and no `leaveOut`: a server of Next.js runs the generated code, so it learns of each CSS file from the module that imports it, and the app calls nothing.

```mermaid
flowchart LR
  app["configure in the app, and the generated code"] --> runtime["runtime.ts"] --> compiler["@umber-style/compiler/runtime"]
```
