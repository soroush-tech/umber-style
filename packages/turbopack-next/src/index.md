# index.ts

The Node entry: `withUmber(nextConfig, options)`, for the config of a Next.js app of the App Router. In `next build` with Turbopack, which takes no plugin, it compiles the whole app first (`compileApp` of the internal package `@umber-style/compiler`) and adds a loader that gives Turbopack the compiled code.

```mermaid
flowchart TD
  read["Next.js reads the config"] --> config["the config of the app: an object, or the result of its function"]
  config --> phase{"the phase of next build?"}
  phase -->|no| same["the config as it is: development is not changed"]
  phase -->|yes| done{"compiled for this app by this process, or the one that started it?"}
  done -->|yes| version["the version from the folder"]
  done -->|no| load{"the compiler loads?"}
  load -->|"vite itself is not there"| missing["an error that says to add vite, the original as its cause"]
  load -->|"another failure"| failed["that error as it is"]
  load -->|yes| compile["findEntries, then compileApp into .umber; the version written"]
  version --> rules["the loader added to the rules of *.ts, *.tsx, *.js, *.jsx"]
  compile --> rules
```

## Decided

- **It needs no options.** `compiled()` in the `configure` of the app is the connection: the build finds the module that has it, and reads everything else from there. `packages` is the one option: the installed component libraries that the app gets `compiled` or `configure` through, as `node_modules` is not searched.
- **Once for a build.** Next.js reads its config more than once per build, also in the processes it starts. An environment variable holds the id of the process that compiled, with the root, and a process or its child that finds it reads the version from the folder. A compile that fails sets nothing.
- **`vite` is imported only in the build phase**, through the dynamic import of the compiler: the config is read also by `next dev` and `next start`, which have no use for it.
- **`vite` is an optional peer.** Only `withUmber` needs it, to run the modules of the app in Node, and only in a build: a component library that passes `compiled` on depends on this package for `/runtime`, and its apps do not install Vite for that. An app that calls `withUmber` installs it. The compiler imports it statically, so a failed load of the compiler is looked at: the error that names `vite` is only for a failure to find the package itself (`ERR_MODULE_NOT_FOUND` of an `import`, `MODULE_NOT_FOUND` of a `require`); a subpath of it, another package or any other failure passes on as it is.
- **The env of the config** is given to the compile as `define`, as the bundler puts it in place of `process.env.NAME`; `pageExtensions` says which files are entries.
- **The rule** has a condition: not a module of a package, and the text has `styled` or `compiled`. It is added after the rules the app has for the same kind of file, which stay.
- **The loader is given by its file**, not by its name: Turbopack looks a name up from the project, and an app that wraps its config with a component library may not have this package itself.
- **The option `version`** of the loader changes with the output, or Turbopack would give the cached code of an earlier build.
- **The folder `.umber`** is in the root of the project and ignores itself with its own `.gitignore`.
- The build of this package puts the compiler in `dist`, as it is not published: it is a `devDependency`, and what its code imports is a `dependency` or a peer of this package. `include` of `tsconfig.json` names the entries of the compiler that are bundled, so that the build can emit their declarations.

## Limits

- The App Router only, and Turbopack only.
- What stays at run time is in `packages/compiler/src/compile/compileApp.md`.
