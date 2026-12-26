# index.ts

The entry of what needs no build tool: the static base of a component (`createBaseExtractor`, [`compile/extractBase.ts`](compile/extractBase.md)), the text of a registration and its check ([`compile/registration.ts`](compile/registration.md)), and what a build and the run time agree on ([`basePlan.ts`](basePlan.md)). A compiler for another build tool starts from here; the Vite plugin is the entry [`vite.ts`](vite.md), a bundler that takes no plugin has [`turbopack.ts`](turbopack.md) and [`loader.ts`](loader.md), and the half that is in the app is [`runtime.ts`](runtime.md).

It holds no logic. `vite` is an optional peer of the package, so nothing that this entry reaches may import a value from it: a type is fine. `index.test.ts` loads the entry with `vite` made unloadable. That is why it imports the files of `compile/` directly, and not `compile/index.ts`, which exports the plugin.

```mermaid
flowchart LR
  index["index.ts"] --> extract["compile/extractBase.ts"]
  index --> registration["compile/registration.ts"]
  index --> plan["basePlan.ts"]
```
