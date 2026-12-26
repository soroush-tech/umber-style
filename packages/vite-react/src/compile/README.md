# compile/

What runs in Node during `vite build`: it finds the styled components of an app, asks the engine for the static base of each, and puts it in the CSS files. It knows a binding by the name of its package only and imports none, so a package for another binding can use the same folder. `index.ts` exports `createCompilePlugin`, the one name that `../index.ts` needs.

| File               | What it is for                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| `plugin.ts`        | The Vite plugin: the hooks, and the state of one build of one environment.                        |
| `findSetup.ts`     | Finds the module of the app that uses `compiled()`, from the entries of the build.                |
| `moduleGraph.ts`   | Runs the setup module and the modules of components in Node, in one graph, and checks the set-up. |
| `extractBase.ts`   | The static base of a component, with its CSS, from its styles.                                    |
| `findComponent.ts` | Where the value of an export is made in the code of its module.                                   |
| `environment.ts`   | Whether a base could be another one in a browser than in Node.                                    |
| `registration.ts`  | The code that registers the classes, and the check that their CSS is there. Text in, text out.    |
