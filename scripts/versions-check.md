# versions-check.mjs

## What it does

The pure part of `check-versions.mjs`, with no file or process access:

- `readCoreVersion(source)`: the string `CORE_VERSION` is set to in the text of
  `packages/core/src/state/sharedState.ts`, or `undefined`.
- `selectPublishable(manifests)`: the manifests whose `private` is not true.
- `findVersionProblems(manifests, coreSource, examples)`: one line for each problem of the family and
  of the examples, empty when there is none.

## Why it exists

The publishable packages carry one version, and `CORE_VERSION` names it, but a package bumped alone or a
forgotten `CORE_VERSION` passed every gate. The decisions are here so that `versions-check.test.mjs` can
test them at 100% without a file (`pnpm test:scripts`); the CLI reads the manifests and prints.

## The data

- A manifest is a parsed `package.json`. The family is every manifest under `packages/` whose `private`
  is not true: the list is never written out, so a new package joins it by existing.
- A sibling is a dependency whose name is the name of a member of the family. A private package
  (`@umber-style/eslint-config`) is not a sibling.
- An example is `{ file, manifest }` for a folder under `examples/`. It is outside the workspace and
  installs from npm, so in it a family dependency (`umber-style` or `@umber-style/*`) is read by its
  name and takes the version itself, not `workspace:*` (#337).

## The logic

```mermaid
flowchart TD
  manifests["manifests"] --> family["keep the publishable ones"]
  family --> split{"one version?"}
  split -->|no| splitLine["line: each version with its packages"]
  split -->|yes| core
  splitLine --> core{"CORE_VERSION found?"}
  core -->|no| missing["line: not declared"]
  core -->|yes| same{"equals every version?"}
  same -->|no| differs["line: CORE_VERSION and the versions"]
  same -->|yes| ranges
  missing --> ranges["each sibling in each dependency field"]
  differs --> ranges
  ranges --> form{"the form of its field?"}
  form -->|"dependencies, optionalDependencies, peerDependencies, devDependencies: workspace:*"| ok["no line"]
  form -->|another| rangeLine["line: package, sibling, found, expected"]
  examples["examples"] --> each["each family dependency in each dependency field"]
  each --> exact{"exactly the family's version?"}
  exact -->|yes| fine["no line"]
  exact -->|no| exampleLine["line: file, dependency, found, expected"]
```

## What it guarantees

- A package of another version is named with the versions found and the packages that have each.
- `CORE_VERSION` is compared with every version of the family, so a split family also fails it.
- A sibling in `dependencies`, `optionalDependencies`, `peerDependencies` or `devDependencies` that is not `workspace:*` (the exact version on every channel, #143), is named with its package and field (AGENTS.md and `packages/packages.md`).
- A family dependency of an example that is not exactly the family's version (another version, a range,
  `workspace:*`) is named with its file and field.

## Decisions

- `CORE_VERSION` is read with `indexOf` between the quotes of its declaration, not a regular
  expression: nothing in it can backtrack.
- Every kind of sibling takes `workspace:*`: pnpm publishes the exact version, so the family moves together (#143).

## Limits

- It reads the declaration `export const CORE_VERSION = '...'` as written today; another form (a
  double-quoted string, a template) is reported as not declared.
- It does not check `peerDependencies` on packages outside the family, nor the release notes (that is
  `check-release-notes.mjs`).
- Between the commit that changes the version and its release, an example names a version that is not
  on npm yet: the check compares with the tree, not the registry.
- While the family is split, an example passes with any of its versions; the split itself fails.
