# packageNames.ts

The packages of UmberStyle that the build knows by name. The build of a Vite app and the step before a Next.js build read the same lists.

```mermaid
flowchart TD
  import["an import in the app"] --> engine{"in ENGINE_PACKAGES?"}
  engine -->|yes| inGraph["runs in the graph of the build, with its engine"]
  engine -->|no| node["loaded by Node, unless the app lists it in packages"]
  import --> styled{"styled, from one of STYLED_ENTRIES of the binding?"}
  styled -->|yes| pure["its call is marked as pure: a component that nothing uses leaves the JavaScript"]
  styled -->|no| kept["still compiled, and never marked"]
```

- **`ENGINE_PACKAGES` decides whether a build works.** A package that leads to the engine and is missing here is loaded by Node, with another copy of the engine. The setup module then configures that copy, and the build ends with "does not configure the default style". A package counts also when the app does not import it itself: `umber-style/react` leads through `react-umber`. A new package under `@umber-style/` is in it by the pattern; one with a name of its own has to be added.
- **`STYLED_ENTRIES` decides only what an unused component costs.** A component is found by its value, not by its import, so one from an entry that is missing here is compiled all the same.
- **The entries are those of the web.** `react-native-umber` is in the first list and not in the second: its components have no CSS.
- **`@umber-style/styled` has `styled` as its default export too** (`DEFAULT_STYLED_ENTRY`). The default import of any other entry is not `styled`.
- **The tests hold the first list against the folders of `packages/`**, so a published package that has another name fails them until it is added.
