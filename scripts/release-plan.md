# release-plan.mjs

## What it does

The pure part of the plan of `prerelease-versions.mjs`, with no file and no registry access of its own:

- `readPrereleaseNumbers(versions, target, channel)`: the N of every `<target>-<channel>.N` in a list of
  versions.
- `findRunVersion(versionLists, target, channel)`: the one version of a run. On `stable` the target; on
  `alpha` and `rc`, `<target>-<channel>.N` with N one above the highest of any package of the family, `0`
  when none has one.
- `checkGivenVersion(version, target, channel)`: why a version handed to a publish job cannot be the
  version of the run, or `undefined` when it can.
- `splitCoreFirst(dirs, coreDir, channel)`: the packages of a run in two waves, `first` and `rest`.
- `formatPlan(plan)`: the `version=`, `packages=`, `first=` and `rest=` lines that the `prepare` job of
  `cd-packages.yml` writes to `$GITHUB_OUTPUT`, the lists as JSON arrays.

## Why it exists

The release workflow works the version of a run out once, in `prepare`, and publishes each package in a job
of its own ([#139](https://github.com/soroush-tech/umber-style/issues/139)). Before, one job worked out the
number of each package as it went, and one release went out as `alpha.0` and `alpha.1` at once
([#138](https://github.com/soroush-tech/umber-style/issues/138)). The script reads the registry and the
manifests; the decisions it takes on what it read are here, tested at 100% by `release-plan.test.mjs`
(`pnpm test:scripts`).

## The logic

```mermaid
flowchart TD
  plan["prerelease-versions.mjs --plan"] --> run{"channel"}
  run -->|stable| target["version = target"]
  run -->|"alpha, rc"| family["N = highest target-channel.N of any package + 1, or 0"]
  family --> pre["version = target-channel.N"]
  target --> split["splitCoreFirst"]
  pre --> split
  split -->|stable| core["first = the core, if in the run; rest = the others"]
  split -->|"alpha, rc"| all["first = empty; rest = every package"]
  core --> lines["formatPlan: version, packages, first, rest"]
  all --> lines
  given["prerelease-versions.mjs --version=V"] --> check{"checkGivenVersion"}
  check -->|"target on stable, target-channel.N otherwise"| ok["write V"]
  check -->|anything else| refuse["the reason, and the script fails"]
```

## The data

- `versionLists` holds one list per publishable package: every version npm has of it.
- `dirs` are folder names under `packages/`, dependencies first; both waves keep that order.
- An empty run gives `version=` and empty lists, which the workflow reads as nothing to publish.

## Decisions

- **One N for the family.** N is read across every publishable package, so a re-run after a partial
  failure, or a run of one package, gives every package the same label.
- **The core first, on stable only.** A stable release publishes the exact target of the core, so the core is on
  npm before its dependents land. A prerelease pins its siblings exactly, and the owner chose to publish
  every package of an alpha or rc at once.
- **The waves are worked out here, not in the workflow.** The expressions of a workflow cannot filter a
  list; two JSON arrays feed two matrices as they are.
- **A given version is checked against the target**, so a publish job never writes a version of another
  target or channel than the one in its checkout.

## Limits

- It does not know which packages depend on which: the order comes from the script.
- A first wave holds the core alone. A package that other packages depend on (`@umber-style/cache`,
  `@umber-style/react`) is published in the same wave as its dependents, so for the minutes between the
  two a dependent can name a version that is not on npm yet.
