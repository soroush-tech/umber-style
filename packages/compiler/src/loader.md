# loader.ts

The loader of a bundler that takes no plugin, in the form of a webpack loader, which Turbopack runs. It compiles nothing: `compileApp` (`compile/compileApp.ts`) has done that before the build, and the loader gives its output.

```mermaid
flowchart LR
  module["a module: its path and its text"] --> name["nameOutput: a hash of both"]
  name --> exists{"a file of that name in the output folder?"}
  exists -->|yes| compiled["the compiled code"]
  exists -->|no| same["the module as it is"]
```

## Decided

- **The name is a hash of the path and the text.** A module that is not the text that was compiled, such as one that another loader changed first, is left as it is, so no stale code is ever given. The separators of the path are made the same, as the loader gets those of the platform and the compile has those of Vite.
- The option `version` is not read. It is there to change with the output, so that a bundler that keeps what the loader gave asks again.
- It imports nothing of `vite`: it runs in every worker of the build.
