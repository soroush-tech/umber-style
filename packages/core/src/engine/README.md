# engine/

The engine a binding builds on: `createEngine` and its lazy twin, its stylers and its checks, the one configuration of a program, the argument handling of `css` and `styled`, the wrappers every binding shares and the stand-ins that let a module define a component before the engine exists. Imports every other folder but `server`.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File                         | What it is for                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| `configuration.ts`           | The one configuration of a program, the rule for a second `configure` call and its comparison.       |
| `createComponentWrappers.ts` | The wrappers of a styled component, made with the `createElement` of a binding.                      |
| `createEngine.ts`            | `createEngine` and `createLazyEngine`: one cache, one base theme, theme classes, sheets and stylers. |
| `css.ts`                     | The argument handling of `css()` and `styled()`: a call into one style, a sheet entry, a `toString`. |
| `engineChecks.ts`            | The development checks of an engine: the warner, the view guard, and what a style function returns.  |
| `engineStyler.ts`            | `createStyler`: the style list of a component and the classes of a render.                           |
| `engineTypes.ts`             | The `Engine` and its companion types: the styler, the theme text and the family of engines.          |
| `lazyComponent.ts`           | Stand-ins for a component or a sheet defined before the engine exists.                               |
| `lazyRecord.ts`              | Records and objects whose values are made on first read.                                             |
| `tagShorthands.ts`           | `withTagShorthands`: a member for each HTML and SVG tag on `styled`.                                 |
