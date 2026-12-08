# rootBlocks.ts

## What it does

The pure functions on the blocks of a root theme or theme set (`RootTheme`): `listRootNames` (every variable
any block declares), `readRootReferences` (the variables a variable's value refers to, over every block) and
`createRootRuleList` (the rules of the blocks with the variables written so far).

## Why it exists

A root theme used to be one rule, `:where(:root){...}`. A theme set is several rules that grow together, so
the cache, the extraction and the pruning all need to ask the same questions of "the blocks" rather than of one
declaration list. A root theme alone is a set of one block, which writes exactly the text it always wrote.

## The logic

```mermaid
flowchart TD
  names["names written so far"] --> each["for each block: keep the names it declares"]
  each --> body{"declarations or color-scheme?"}
  body -->|none| skip["no rule for this block"]
  body -->|some| rule["selector{body} inside the block's at-rules"]
  rule --> layers{"layers?"}
  skip --> layers
  layers -->|yes| one["one rule: @layer prefix-theme{all rules}"]
  layers -->|no| many["one rule for each block"]
```

## What it guarantees

- A set of one block with no at-rule writes `@layer <prefix>-theme{<selector>{...}}`, as the root rule did.
- The order of the variables is the order of `names`; a block only writes those it declares.
