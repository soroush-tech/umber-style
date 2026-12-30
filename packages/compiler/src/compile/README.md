# compile/

What runs in Node during `vite build`, or before a build of a bundler that takes no plugin: it finds the styled components of an app, asks the engine for the static base of each, and puts it in the CSS files. It knows a binding by the name of its package only and imports none, so the packages of all bindings share it. `index.ts` exports `createCompilePlugin`, which `../vite.ts` uses; `../turbopack.ts` exports `compileApp` from its own file. `extractBase.ts` and `registration.ts` import nothing of `vite`, and `../index.ts` exports them from their own files.

| File                 | What it is for                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `plugin.ts`          | The Vite plugin: the hooks, and the state of one build of one environment.                        |
| `compileApp.ts`      | The compile of a whole app for a bundler that takes no plugin: CSS files and code, in a folder.   |
| `transformModule.ts` | What both do with one module: the compiled exports, and their plans.                              |
| `findSetup.ts`       | Finds the module of the app that uses `compiled()`, from the entries of the build.                |
| `packageFilter.ts`   | Whether a module is of an installed package that the option `packages` names.                     |
| `packageNames.ts`    | The packages of UmberStyle that the build knows by name.                                          |
| `moduleGraph.ts`     | Runs the setup module and the modules of components in Node, in one graph, and checks the set-up. |
| `extractBase.ts`     | The static base of a component, with its CSS, from its styles.                                    |
| `findComponent.ts`   | Where the value of an export is made in the code of its module.                                   |
| `environment.ts`     | Whether a base could be another one in a browser than in Node.                                    |
| `registration.ts`    | The code that registers the classes, and the check that their CSS is there. Text in, text out.    |
