# runtime.ts

The entry that is in the app: `compiled()`, which goes in `configure({ plugins })`, `leaveOut`, which the code of a server may call, and `registerCompiled` and `withPlan`, which only the generated code calls. It holds no logic: the four and the types `CachePlugin` and `CompiledStyles` are those of `@umber-style/compiler/runtime`, and `packages/compiler/src/runtime.md` has the model.

It is an entry of this package, and not of the compiler, because the app installs this package alone: the plugin names `@umber-style/vite-react/runtime`, both to find the setup module and in the code it generates.

```mermaid
flowchart LR
  app["configure in the app, its server, and the generated code"] --> runtime["runtime.ts"] --> compiler["@umber-style/compiler/runtime"]
```
