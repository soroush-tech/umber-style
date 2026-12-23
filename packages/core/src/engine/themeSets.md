# themeSets.ts

## What it does

`createThemeSets({ cache, adoptTheme, readTokens })` gives the engine `declareRootSet`, `declareThemeSet` and `registerThemeSet`:
the ways a provider with `themes` reaches the cache. Both declare every name through the tokens of the
engine, build the blocks with `theme/themeSetBlocks.ts`, name them by their hash, and hand them to the cache.

## Logic

```mermaid
flowchart TD
  themes["a theme for each name"] --> register["root only: registerThemeSet, the set for the conditions"]
  register --> adopt["adoptTheme of the default name"]
  adopt --> declare["tokens.declare of each"]
  declare --> kind{"root or nested?"}
  kind -->|root| rootBlocks["createRootSetBlocks, id prefix-root-hash"]
  rootBlocks --> insertRoot["cache.insertRootSet (with the options of the call: isRendered)"]
  kind -->|nested| probe["blocks with no class name, hashed: the class id"]
  probe --> real["blocks with the id as the class, cache.insertThemeSet"]
  real --> classes["createThemeClassName: the id and the boundary marker"]
```

## Decisions

- `registerThemeSet(settings)` tells the cache the set of the page: its attribute, the `light` or `dark` of
  each name (a `'light dark'` or missing scheme is left out), the default name, or the two names that
  `'system'` picks; and, under a named default that follows the device, those two names as `follow`. The conditions compiled afterwards read it (`style/serialize.md`). `declareRootSet`
  calls it first; it is also on the engine because a provider that does not declare through the engine (the
  server build of the server components, which writes the rules itself) must register the set too, and a
  provider of the client build registers it during its render, before its effect declares the root rule, as
  the styles below it compile while it renders. Only the outermost provider's set is registered: a nested
  provider with names of its own does not add its names, since two sets could give one name two schemes.

- The class of a nested set is named by its blocks written with an empty class name, so that the selector,
  which holds the class, is not part of what the id is made of.
- A theme given to `declareRootSet` is a whole theme: the provider merges it over the theme above. One given to
  `declareThemeSet` is what the provider changes (following) or the whole theme of each name (switch), with the
  whole themes the provider above can show as `inherited`, declared too: the switch leaves to the page what is the
  same in every name and every state above.
- A set whose themes differ in a part that keeps its real value (`asIs`) warns once in development and in tests (anywhere but production): no variable
  carries that part, so a switch of the attribute cannot change it at the first paint (`warnKept`, through
  `Tokens.readKept`).
