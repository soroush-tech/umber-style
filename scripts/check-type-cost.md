# check-type-cost.mjs

## What it does

`node scripts/check-type-cost.mjs <react|register-chain|hybrid>` compiles two TypeScript programs of one fixture
with the TypeScript of the fixture's package, reads the number of instantiations and types from
`--extendedDiagnostics`, and fails when the difference between them is over the fixture's budget. The
first program is the fixture; the second imports the same modules and does nothing with them.

| Name             | Fixture                                                                                                             | Baseline                                                 | Budget  | Run by                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------- | -------------------------------------------- |
| `react`          | a design system, `packages/react/type-cost/designSystem.tsx` (`tsconfig.json`)                                      | `engineOnly.ts` (`tsconfig.engine.json`)                 | 164,000 | the typecheck of `@umber-style/react`        |
| `register-chain` | the app of the register chain, `fixtures/register-bridge/chain-app/src` (`tsconfig.json`)                           | `chain-app/baseline/index.ts` (`tsconfig.baseline.json`) | 21,600  | the typecheck of that app                    |
| `hybrid`         | a design system on `umber-style/react-hybrid`, `packages/react-hybrid/type-cost/designSystem.tsx` (`tsconfig.json`) | `engineOnly.ts` (`tsconfig.engine.json`)                 | 14,300  | the typecheck of `@umber-style/react-hybrid` |

## Why it exists

The types of the React binding can grow expensive for the checker as shapes get deeper. A count of
instantiations is the same on every run for one version of TypeScript and of `@types/react`, where a time
is not, so it can be a gate. The page `docs/typed-styles.md` ("How the cost of the types is kept")
explains the cost and the budgets.

The second fixture is the end of a chain of three packages
([#107](https://github.com/soroush-tech/umber-style/issues/107)): an app that reads its registered themes
through the built declarations of a styling layer and of a design-system layer, by every API. A change
to `Register`, `Theme` or the types the layers infer that makes that read costly fails here, where the
design system of the first fixture would not see it: that fixture has no registry and no layer.

The third fixture is the shared style types of `umber-style/react-hybrid` (the intersection of the web and React Native styles, `SharedStyledComponent`, state blocks), which neither of the others loads. It is the baseline for moving those types into `@umber-style/core` ([#197](https://github.com/soroush-tech/umber-style/issues/197)).

## The logic

```mermaid
flowchart TD
  name["the fixture named by the argument"] --> known{"react, register-chain or hybrid?"}
  known -->|no| unknown["print the names, exit 1"]
  known -->|yes| find["find tsc through the fixture's package"]
  find --> a["compile the fixture: --extendedDiagnostics --singleThreaded"]
  find --> b["compile the baseline, same flags"]
  a --> ok1{"exit status 0?"}
  b --> ok2{"exit status 0?"}
  ok1 -->|no| throw["print its output, throw 'does not compile'"]
  ok2 -->|no| throw
  ok1 -->|yes| count["read Instantiations and Types"]
  ok2 -->|yes| count
  count --> diff["fixture minus baseline"]
  diff --> budget{"instantiations <= budget?"}
  budget -->|yes| pass["print the cost, exit 0"]
  budget -->|"no, or not a number"| fail["print the pointer to docs/typed-styles.md, exit 1"]
```

The comparison is written `!(instantiations <= budget)`, so a count that could not be read (`NaN`) fails
too.

## The data

- `FIXTURES`: name -> what it is called in the output, the package whose `tsc` compiles it, the folder of
  its tsconfigs, the program, the baseline and the budget.
- Each budget is over what TypeScript 7.0.2 with `@types/react` 19.3.0 counts: 164,000 over 145,508 for
  `react` (138,196 before the style functions read the theme as references, #11; the form of the props
  before it counted 175,941), 21,600 over 19,666 for `register-chain` (about 10%, set again with #415), 14,300 over 11,858 for `hybrid` (about 20%). The comment says to set them again, the same way, when either is upgraded.

## What it guarantees

- A single-threaded compile: with several checkers a type two files need is counted once in each and the
  split of files moves the total.
- The baseline is subtracted, so the number is the cost of the fixture's shapes. In the workspace the
  programs of the chain compile the engine from its source (about 173,000 instantiations of the 187,518
  that the app's program counts), which the baseline holds too.
- Output of a failed compile is printed before the error is thrown.

## Decisions

- Instantiations are the budget, not time or memory.
- The budget is a number set by hand with a margin, not computed.
- The chain is measured by the typecheck of its app, not of `@umber-style/react`: the app reads the
  built declarations of the two layers, which `pnpm typecheck` writes first, in the order of the
  dependencies.

## Limits

- It measures three fixtures; a shape none has is not measured (`docs/typed-styles.md` says so).
- The chain is measured in the workspace, where the layers read the engine's source; from the tarballs
  (`pnpm smoke:packed`) it is checked but not measured.
- A new TypeScript or `@types/react` version changes the counts and needs the budgets set again.
- It has no test file.
