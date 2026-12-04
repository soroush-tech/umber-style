# prerelease-versions.mjs

## What it does

`node scripts/prerelease-versions.mjs <alpha|rc|stable> [--skip-released] [--dry-run] [--plan | --version=<version>] <dir|all>...`
turns the packages of one release run into the versions it publishes, in the CI checkout only, and prints
`PKGS=<dirs>` (dependencies first) for `$GITHUB_ENV`. On `alpha` and `rc` it rewrites each package's
`package.json` version to `<target>-<channel>.N`, points workspace dependencies outside the run at
their newest prerelease, and turns every `workspace:` range of the published dependency fields of each
package of the run into `workspace:*`, so the prerelease depends on the exact versions of its siblings
(`pinWorkspaceSiblings` of `exact-siblings.mjs`). On `stable` it keeps the versions and the ranges and
only orders the packages. The core's source holds its version too (`CORE_VERSION` in
`packages/core/src/state/sharedState.ts`, read by the two-copies warning), so on `alpha` and `rc` the script writes the
prerelease version there as well, in the checkout only (`writeCoreVersion` of `versions-check.mjs`, which has the test).

Two modes serve the jobs of the release workflow ([#139](https://github.com/soroush-tech/umber-style/issues/139)):

- `--plan` works the run out and writes no file. In place of `PKGS=` it prints `version=`, `packages=`,
  `first=` and `rest=` for `$GITHUB_OUTPUT`: the one version of the run, and the packages as JSON arrays,
  dependencies first, the core alone in `first` on `stable` (`release-plan.mjs`). The `prepare` job runs it
  once.
- `--version=<version>` writes the version given in place of the one it would work out, to every package of
  the run, after checking that it is the target (`stable`) or `<target>-<channel>.N`. Each publish job runs
  it with the version and the packages of `prepare`, and publishes its one package. Every package of the
  run gets the version, not only the one published, because `workspace:*` is written as the version of the
  sibling in the checkout.

## Why it exists

A `package.json` always holds the target version (`2.0.0`), never a prerelease; nobody edits it for an
alpha. `.github/workflows/cd-packages.yml` calls it with `--plan` in its `prepare` job, then with
`--version` there, before the build and the smoke test, and again in each publish job before the package
is published. Nothing is committed. `docs/releasing.md` describes the channels and the jobs.

## The logic

```mermaid
flowchart TD
  args["channel and flags and names"] --> known{"channel is alpha, rc or stable?"}
  known -->|no| fail["::error::, exit 1"]
  known -->|yes| reg["fetch every version of every publishable package from npm"]
  reg --> pick["run = named packages, or every publishable one for 'all'"]
  pick --> check{"private, or version holds a prerelease?"}
  check -->|yes| fail
  check -->|no| chan{"channel is stable?"}
  chan -->|no| rel{"target already on npm?"}
  rel -->|"yes, --skip-released"| drop["drop it from the run"]
  rel -->|"yes, otherwise"| fail
  rel -->|no| keep["stays in the run"]
  drop --> order
  keep --> order["order: dependencies first, only those in the run"]
  chan -->|yes| stskip{"--skip-released and target on npm?"}
  stskip -->|yes| drop
  stskip -->|no| keep
  order --> version{"--version given?"}
  version -->|no| work["version = target, or target-channel.(highest N of the family on npm + 1, or 0)"]
  version -->|yes| given["version = the one given"]
  work --> fits{"the target on stable, target-channel.N otherwise?"}
  given --> fits
  fits -->|no| fail
  fits -->|yes| alpha{"alpha or rc?"}
  alpha -->|yes| bump["every package of the run gets the version"]
  bump --> deps["a dependency outside the run: point it at its newest target-channel.N"]
  deps --> none{"it has none on npm?"}
  none -->|yes| fail
  none -->|no| pin["each package of the run: every workspace: range of dependencies, peerDependencies, optionalDependencies becomes workspace:*; print the names"]
  pin --> dry{"--dry-run or --plan?"}
  dry -->|no| write["write each package.json"]
  dry -->|yes| print
  write --> print{"--plan?"}
  alpha -->|no| stabledep{"a dependency outside the run is not on npm at its version?"}
  stabledep -->|yes| fail
  stabledep -->|no| print
  print -->|no| pkgs["print PKGS="]
  print -->|yes| plan["print version=, packages=, first=, rest="]
```

A dependency outside the run whose target is already released keeps its version. The dependencies read for
the order and the pointing are `dependencies` and `peerDependencies` whose spec starts with `workspace:`;
the pin also rewrites `optionalDependencies`. `devDependencies` never reach a consumer and are left as they
are.

## What it guarantees

- A prerelease can never reach `latest` by being published as it is: a `package.json` holding one is
  refused on every channel.
- N is one above the highest on npm for that target and channel among every publishable package, one number for the family (#138): a rerun does not repeat a version, and a rerun after a partial failure, or a run of one package, gives every package the same label.
- An alpha or an rc depends on exactly the versions of its siblings it was published with
  (`"@umber-style/core": "0.9.1-alpha.1"`): `pnpm publish` writes `workspace:*` as the exact version. A
  stable release keeps `workspace:^`, published as `^<version>`, so a package can be patched alone.
- Order puts a dependency before its dependents, so a dependent never points at a version not yet on npm.
- With `--dry-run` it prints what would be published (`name: old -> new`, and `name: depends on the exact
  version of <siblings>`, on stderr) and writes no file.
- Only `PKGS=...`, or the four lines of `--plan`, go to stdout, so `>> "$GITHUB_ENV"` and
  `>> "$GITHUB_OUTPUT"` are safe; the messages go to stderr.
- Every package of a run carries one target: a run whose packages differ fails (`check:versions` runs
  before it in the workflow, so this is a second guard).
- With `--version`, a publish job writes the version of `prepare`, never one it works out itself: a re-run
  of the job, after other packages of the run reached npm, still publishes the same version.

## Decisions

- Versions are read from the registry with `fetch`, as `check-release-notes.mjs` does, so no `npm` binary
  is looked up on `PATH`.
- `all` is every publishable package, and with it a package already released is skipped rather than an
  error (`--skip-released`), on `stable` too ([#139](https://github.com/soroush-tech/umber-style/issues/139)):
  the run lists only what it publishes. A named stable package already on npm stays in the run, and its
  publish job skips it, so a dispatch of it can still make its missing GitHub Release.
- `--version` writes the whole run, not the one package of the job: one package alone would see its
  siblings as outside the run and point them at the newest prerelease on npm, which in a run whose
  packages publish at once is the one before.
- **A prerelease pins its siblings** ([#106](https://github.com/soroush-tech/umber-style/issues/106)). A caret
  on a prerelease, `^0.9.1-alpha.0`, also matches `0.9.1-rc.0`, since `rc` sorts after `alpha`: an app that
  installed `@umber-style/react@0.9.1-alpha.0` got the core of the rc, of another design, and its types
  broke. An exact version takes only the prerelease the package was built and tested with. The nested copy
  that an exact version brings when a sibling is patched alone (the reason for `workspace:^`) does not
  apply: a prerelease is installed as one family on one tag.
- Only the packages of the run are pinned. A dependency outside the run that is pointed at its prerelease is
  not published by the run, so its ranges are left; `smoke-packed.mjs` accepts `workspace:*` in a package
  whose version is a prerelease and checks that the tarball holds the exact version.
- The rewrite is in its own module, `exact-siblings.mjs`, tested at 100% by `exact-siblings.test.mjs`
  (`pnpm test:scripts`); this script, which reads the registry, only calls it.

## Limits

- A registry answer other than 200 or 404 fails the run.
- It has no test file of its own (the pin has, in `exact-siblings.test.mjs`, and the version, the check of
  a given one and the waves, in `release-plan.test.mjs`); the doc `docs/releasing.md` lists `--dry-run` and
  `--plan` as checks made before the workflow ever ran.
- A named run that publishes one package pins it to the newest prerelease of each sibling outside the run
  on the same channel, as it is on npm: the tarball test packs the sibling from the checkout, not that
  prerelease.
