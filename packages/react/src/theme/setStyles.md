# setStyles.ts

## What it does

The text of the rules of a theme set for the browser part of a provider of the server components build, which
has no cache: `declareRecord` (the declarations of a theme, by name), `createRootSetStyle` (the one style
element of a root set, and the one rule `keepRootRule` leaves alone) and `createNestedSetStyles` (the class
of a nested set). It makes the same blocks as the engine does (`theme/themeSet.ts` of the core), with every
variable and no pruning, because a style element is sent before the elements below it render.

## Logic

```mermaid
flowchart TD
  scope["ScopeTheme and ScopeSet, plain data"] --> kind{"root or nested?"}
  kind -->|root| under["the base theme under each name, when it was sent"]
  under --> rootBlocks["createRootSetBlocks, then createThemeSetRules"]
  kind -->|nested| own["each name's own declarations, or for a switch the whole theme of each name and the themes above"]
  own --> nestedBlocks["createNestedSetBlocks, then createThemeSetRules"]
  rootBlocks --> styleOne["style element: layer order, properties, rules, href = rootId"]
  nestedBlocks --> styleTwo["style element of the class, then the other classes' elements"]
```

## Decisions

- A set is one rule with layers: `keepRootRule` can leave that one alone. Without layers it is one rule for each
  block and no rule is returned for `keepRootRule`.
