# turbopack.ts

The entry for a bundler that takes no plugin: `compileApp` and its types ([`compile/compileApp.ts`](compile/compileApp.md)). The package of such a build tool (`@umber-style/turbopack-next`) calls it before the build and puts the loader ([`loader.ts`](loader.md)), an entry of its own, in the rules of the bundler.

It holds no logic. It reaches `vite`, so a package imports it only when a build is run.

```mermaid
flowchart LR
  package["@umber-style/turbopack-next"] --> turbopack["turbopack.ts"] --> compileApp["compile/compileApp.ts"]
```
