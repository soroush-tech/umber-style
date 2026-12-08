# themeSets.ts

## What it does

`createThemeSets({ cache, adoptTheme, readTokens })` gives the engine `declareRootSet` and `declareThemeSet`:
the two ways a provider with `themes` reaches the cache. Both declare every name through the tokens of the
engine, build the blocks with `theme/themeSet.ts`, name them by their hash, and hand them to the cache.

## Logic

```mermaid
flowchart TD
  themes["a theme for each name"] --> adopt["adoptTheme of the default name"]
  adopt --> declare["tokens.declare of each"]
  declare --> kind{"root or nested?"}
  kind -->|root| rootBlocks["createRootSetBlocks, id prefix-root-hash"]
  rootBlocks --> insertRoot["cache.insertRootSet"]
  kind -->|nested| probe["blocks with no class name, hashed: the class id"]
  probe --> real["blocks with the id as the class, cache.insertThemeSet"]
  real --> classes["createThemeClassName: the id, the boundary marker, the scheme marker of a fixed mode"]
```

## Decisions

- The class of a nested set is named by its blocks written with an empty class name, so that the selector,
  which holds the class, is not part of what the id is made of.
- A theme given to `declareRootSet` is a whole theme: the provider merges it over the theme above. One given to
  `declareThemeSet` is what the provider changes (following) or the whole theme of its mode (fixed).
