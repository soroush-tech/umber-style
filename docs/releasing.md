# Releasing

After this page you can publish the packages to npm, try a change in a real app before it reaches everyone, install a prerelease as a consumer, and check that what npm holds is what you meant to ship.

The packages are `@umber-style/core`, `@umber-style/cache`, `@umber-style/server`, `@umber-style/css`, `@umber-style/rtl`, `@umber-style/motion`, `@umber-style/is-prop-valid`, `@umber-style/react`, `@umber-style/next`, `@umber-style/vite-react`, `@umber-style/vite-vue`, `@umber-style/turbopack-next`, `@umber-style/nuxt`, `@umber-style/react-native`, `@umber-style/vue`, `@umber-style/react-hybrid`, `@umber-style/styled`, `@umber-style/eslint-plugin`, `react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber` and `umber-style`: every folder of `packages/` that is not private. They are published by one workflow, by hand, never from a push or a merge.

## Channels

A release goes through one of three channels. `package.json` always holds the target version (`0.1.0`), never a prerelease: the workflow adds the suffix in its own checkout and commits nothing.

| Channel  | Published as    | npm dist-tag | Run from                              | GitHub Release |
| -------- | --------------- | ------------ | ------------------------------------- | -------------- |
| `alpha`  | `X.Y.Z-alpha.N` | `alpha`      | any branch whose `ci-ok` check passed | none           |
| `rc`     | `X.Y.Z-rc.N`    | `rc`         | `main`, once its `ci-ok` check passed | pre-release    |
| `stable` | `X.Y.Z`         | `latest`     | `main`, once its `ci-ok` check passed | release        |

`N` is one above the highest `X.Y.Z-<channel>.N` of any package of the family already on npm, and `0` when there is none: one number for every package, so a run, a re-run after a failure, or a run of one package give them all the same label (#138). It is worked out once per run, before anything is published. Nobody edits it. The first alpha of `0.1.0` is `0.1.0-alpha.0`.

A prerelease never lands on `latest`: it is always published under its channel's tag, and the run fails if `latest` ever points at one. A version already on npm is skipped, and a target that is already released cannot get a prerelease. A change that alters behaviour or the API goes alpha, then rc, then stable. Only a maintenance or documentation-only patch may go straight to stable.

## Before the first dispatch

1. Set `version` in each `package.json` to the target, following [semver](https://semver.org): a patch for a fix, a minor for new API, a major for a break. Raising the peer range of `react`, `react-native` or `vue` past what consumers have counts as a break.
2. Add `packages/<package>/release-notes/<version>.md`. It starts with `## <name>@<version>`, says in one line what changed and links the issue with an absolute URL, then lists only the sections that apply: Added, Changed, Fixed, BREAKING CHANGES (with the migration), Packaging (peer ranges, dependency changes). One file per target, never one per alpha or rc: update it as the alphas go.
3. `pnpm check:release-notes` fails if a publishable package has no notes for its version, and, in the pre-commit hook, if a staged package is not ahead of the version that `latest` points to on npm. CI runs the first check.
4. `pnpm smoke:packed` builds the packages and runs the packed-tarball test below. CI runs it for every pull request.

## Dispatch

In the repository on GitHub, open Actions, choose **CD - Packages (npm)**, and Run workflow:

- **Use workflow from**: the branch. For `alpha` it is the branch with the change, once its CI has passed. For `rc` and `stable` it must be `main`.
- **package**: one package, or `all`. `all` publishes every package whose version is not on npm yet.
- **channel**: `alpha`, `rc` or `stable`.

The packages depend on each other:

1. `@umber-style/core`, `@umber-style/is-prop-valid` and `@umber-style/eslint-plugin`, which depend on no other package of the family (the plugin has `eslint` and `oxlint` as optional peers)
2. `@umber-style/cache`, `@umber-style/server`, `@umber-style/css`, `@umber-style/rtl` and `@umber-style/motion`, which depend on the core alone (`@umber-style/motion` also has optional peers on `react`, `vue` and the two bindings, for its `react` and `vue` entries: they are `workspace:*` and published as the exact version, and a package manager does not install them for it)
3. `@umber-style/react-native` and `@umber-style/vue`, which depend on the core and `@umber-style/cache` (the `createCache` they re-export), and `@umber-style/react`, which depends on the core, `@umber-style/cache` and `@umber-style/is-prop-valid`
4. `@umber-style/react-hybrid`, which depends on the core and the two bindings it picks from, `@umber-style/styled`, which depends on `@umber-style/react` alone, `@umber-style/next`, which depends on the core, `@umber-style/react` and `@umber-style/server` (and has `next` as a peer), `@umber-style/vite-react`, which depends on the core and `@umber-style/react` (and has `vite` as an optional peer), `@umber-style/vite-vue`, which depends on the core and `@umber-style/vue` (and has `vite` and `vue` as peers), `@umber-style/turbopack-next`, which depends on the core and `@umber-style/react` (and has `next` and `react` as peers, and `vite` as an optional peer), `@umber-style/nuxt`, which depends on the core and `@umber-style/server` (and has `@umber-style/vue` as a peer, and `nuxt` and `@umber-style/vite-vue` as optional peers, so it goes out after those two)
5. `react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber`, which depend on the core, their bindings, `@umber-style/motion`, `@umber-style/rtl` and `@umber-style/is-prop-valid`
6. `umber-style`, which has no regular dependency and declares those four as optional peers: it goes out after them

The server, css, vite-react, vite-vue, turbopack-next and nuxt packages are not in `umber-style`, and `@umber-style/cache` reaches it through the bindings: `@umber-style/server` uses `@umber-style/cache` in its tests only (a `devDependency`), so the two can go out in either order.

A run publishes each package in a job of its own. An alpha or an rc publishes them all at once: each depends on the exact version of its siblings, all the same version. A stable run publishes `@umber-style/core` first and the others at once when it is on npm, so the exact version of the core that they depend on can be installed. With a named package, publish its dependencies first: a prerelease run points each dependency that is not in the run at its newest version on the same channel, and stops with a message to publish that dependency first when there is none. A stable run stops the same way when the version of a dependency is not on npm.

### Dependencies between the packages

A package declares each sibling it depends on as `workspace:*`, in `dependencies` and in `peerDependencies` (optional peers included), which pnpm publishes as the exact version of the sibling, on every channel: `umber-style@0.11.3` depends on `@umber-style/core` `0.11.3`, and `@umber-style/react@0.11.3-alpha.1` on `@umber-style/core` `0.11.3-alpha.1`. The family is released together at one version (`pnpm check:versions`), so an app that installs one version of each package changes nothing; the point is that no package can take another version of a sibling through a range. Before 0.11.3 a stable release published `^<version>` (a caret holds the minor under 1.0.0), so a package could be patched alone, and a library that pins `@umber-style/core` exactly ended up with two copies of it the day a newer patch was out: `@umber-style/react@0.11.2` took `core@0.11.3` through its caret. Two copies work at run time (see [How it works](how-it-works.md#two-copies-in-one-program)), but the bundle carries the core twice and the types split: a `declare module` augmentation applies to one copy and the binding reads the other ([#143](https://github.com/soroush-tech/umber-style/issues/143)). A caret on a prerelease was worse: `^0.2.0-alpha.0` also takes `0.2.0-rc.0`, since the rcs sort after the alphas ([#106](https://github.com/soroush-tech/umber-style/issues/106)). So the family moves together: to update, update every `@umber-style/*` package to the same version. A `devDependency` on a sibling is `workspace:*` too: it never reaches a consumer. `pnpm check:versions` and `pnpm smoke:packed` fail when a sibling in `dependencies` or `peerDependencies` is declared any other way, and `pnpm smoke:packed` checks that every packed `package.json` holds the exact version, with no `^` or `~`.

`scripts/prerelease-versions.mjs` rewrites no range: in an alpha or rc run it writes the prerelease version to every package of the run (and to a dependency outside it, pointed at its newest prerelease on the channel), which is what `workspace:*` resolves to. A package published alone has to be published with its dependencies already on npm, at the exact version it names; the nested copy that an exact version brings when a sibling is patched alone is accepted, since a patch is released for the whole family.

The run is five jobs: `prepare`, then `publish-core` (stable only) and `publish`, then `finish`, then `bench-report`.

1. `prepare` checks the run, once. It checks the branch, and on every channel that `ci-ok` passed on the commit: while CI has not started yet (a commit pushed or merged a moment ago) or still runs, it checks again every minute, for up to 30 minutes, so a run can be dispatched right after a push or a merge, and a commit whose CI failed publishes nothing; that every package of the dispatch has release notes for its target version; that every publishable `package.json` carries the same version (`pnpm check:versions`). Then it works out the version of the run and the packages it publishes (`scripts/prerelease-versions.mjs --plan`): with `all`, a package whose target is already on npm is left out, on every channel. For an alpha or an rc it checks that every package of the run has a release on `latest` (the `0.0.0` placeholder at least). Last, it sets that version in its checkout, builds the packages and runs the packed-tarball test on them. Nothing has reached npm yet, and a failure here publishes nothing.
2. `publish-core`, on `stable` only, publishes `@umber-style/core`. `publish` publishes every other package of the run, one job per package, all at once; on `stable` it waits for `publish-core` and does not run when that failed. Each job installs, makes sure the npm CLI can publish with Trusted Publishing, sets the version from `prepare` in its checkout (`scripts/prerelease-versions.mjs --version=<version>`), builds the package and what it depends on, and publishes it with `pnpm publish` under the channel's tag. A version already on npm is skipped. One package that fails stops no other.
3. `finish` runs after the publish jobs, also when some failed. It checks that every package of the run is on npm at the version (waiting for the registry to list it), writes the one summary of the run (the publish jobs write none: each leaves its result, published or skipped, for `finish`, which lists every package in order as published, skipped or missing), and, for `rc` and `stable`, creates a GitHub Release for each package that is on npm, tagged `<name>@<version>`, with the notes file as its body; it does nothing when the release exists. An rc is a pre-release and is never marked latest. It fails naming each package that is not on npm.

A run that failed part-way is finished with **Re-run failed jobs** on the run's page, not with a new dispatch: GitHub keeps the outputs of `prepare`, so the jobs run again publish the same version, the packages already on npm are skipped, and `finish` runs again. A new dispatch works out a new version: one above the highest of the family on npm, so every package gets the next `N`.

Then `bench-report` makes the benchmark report of what was published: once the registry lists the new version, the scenarios of the gate run with the new version, the last stable and, for an alpha or an rc, the previous one of its channel, each installed from npm, through the action `soroush-tech/bench-action` with no minimum ratio. Only `@umber-style/core` has these scenarios; the other packages get a line that says so. The report is in the summary of the run and, for an rc or a stable release, below the notes of its GitHub Release (the notes file is not changed). The report never fails the release: when it cannot run, the summary says so. How to read it: [Benchmarks](benchmarks.md#the-report-after-a-release).

Publishing uses npm Trusted Publishing: the run gets a short-lived token from GitHub and npm verifies it against the trusted publisher of each package (organization `soroush-tech`, repository `umber-style`, workflow `cd-packages.yml`, environment `cd-packages`). There is no npm token in the repository. When GitHub fails to give npm that token (`IDENTITY_TOKEN_READ_ERROR`, nothing uploaded), the publish of that package is tried again, up to three times; any other error fails the job of that package at once. Git checks are off in `pnpm-workspace.yaml` (`gitChecks: false`), since an alpha is published from a branch.

## Install a prerelease

A consumer never gets a prerelease by accident: `^0.1.0` and `@latest` skip them. An app opts in by tag or by exact version:

```sh
pnpm add @umber-style/react@alpha @umber-style/core@alpha
pnpm add @umber-style/react@rc
pnpm add @umber-style/react@0.1.0-alpha.2
```

Install the packages of one family on the same tag: every `@umber-style/*` package is installed at one version, and a prerelease depends on the exact prerelease of each sibling it was published with, so the packages installed together are the ones tested together. Something wrong: fix it, push, wait for green CI, dispatch again, and the next `alpha.N` follows. To move an app to the release, change the tag to the version, and update every `@umber-style/*` package of the app to it.

After a stable release, `pnpm deprecate-alpha` deprecates the alphas whose release is now on npm, pointing each at the release. It asks for npm's one-time code, and `--dry-run` only lists them.

A prerelease that a later one supersedes, or a release with a known defect, is deprecated in every package at once with `pnpm deprecate-version <version> "<message>"` (for example `pnpm deprecate-version 0.9.1-rc.0 "Superseded: ... Use 0.9.1-rc.1 or later."`). The message says why and what to use instead; it may not hold a quote, a backslash, a dollar sign or a backtick. It asks for npm's one-time code the same way, and `--dry-run` only lists.

## Verify what npm holds

The workspace consumes TypeScript source. What npm hands out is `dist`, swapped in by `publishConfig` when `pnpm pack` or `pnpm publish` runs. `npm publish` does not apply that swap and ships a package that cannot be imported, so always publish through the workflow or `pnpm`. Check the published artifact, not only the metadata:

```sh
npm pack @umber-style/react@0.1.0
tar -xzf umber-style-react-0.1.0.tgz -O package/package.json
# exports, main, module and types must point at ./dist/*, and nothing at ./src
tar -tzf umber-style-react-0.1.0.tgz
# LICENSE, README.md, package.json, release-notes/ and dist/ only; the manifest has no devDependencies
```

If a broken version went out, it cannot be overwritten: bump, publish again, then `npm deprecate '<name>@<range>' 'Broken; use >=<fixed>.'`.

### The packed-tarball test

`pnpm smoke:packed` (`scripts/smoke-packed.mjs`) does the same check before a release, from outside the workspace. It packs every package with `pnpm pack`, in the order above, and inspects each tarball: not private, `exports`, `main`, `module` and `types` all in `dist` and present (`@umber-style/is-prop-valid` has no root entry, and so no `main`, `module` or `types`), no reference to `src`, no `workspace:` range left in its dependencies, each sibling it depends on as the exact version, on every channel (`workspace:*` in the source), nothing in it but `dist`, `LICENSE`, `README.md`, `release-notes` (its release notes, `release-notes/<version>.md`, are in the tarball) and `package.json`, a manifest with no `devDependencies` (they would name the private `@umber-style/eslint-config`, which is not on npm), and no ES module that no export points at (code the entries share) exporting a name renamed to a minified one (`globalStyles as D`): such a re-export made Turbopack add a module for each name a binding imports, which put one more script in the first HTML of a Next.js page ([#84](https://github.com/soroush-tech/umber-style/issues/84)), so the packages with shared code build with `minifyInternalExports: false`. It also checks that each source file that starts with `'use client'` (twelve in `@umber-style/react`: the provider and the other parts a server component renders, and the placeholder of `./next`; one in `@umber-style/next`, its entry with the registry; one in `@umber-style/react-native`, its `ThemeValue`; one in `@umber-style/motion`, the entry `@umber-style/motion/react`) is built into a `.mjs` and a `.cjs` that keep the directive: without it a server component of the Next.js App Router that renders one of them fails, and the fixture apps, which run on the source, would not show it ([#148](https://github.com/soroush-tech/umber-style/issues/148)). It installs all of them together with npm into a temporary folder with `react`, `react-dom` and `vue`, and then checks:

- Every entry and subpath loads with `import` and with `require`, and both give the same names: `@umber-style/cache`, `@umber-style/server/create-instance`, `@umber-style/css/create-instance`, `@umber-style/styled` and the three subpaths of `@umber-style/is-prop-valid` give `default` and the same function by name (`createCache`, `createInstance`, `styled`, `isPropValid`).
- `@umber-style/eslint-plugin`, from the consumer folder: ESLint loads the plugin with `recommended` and `strict` and reports nothing, the CommonJS build is the same plugin, and oxlint loads it through `@umber-style/eslint-plugin/oxlint.json` by the package name and reports nothing (a rule the plugin does not have is refused under `umber-style`, which shows it was loaded).
- A CommonJS file that loads each of those entries as a bundler's Node interop does (the default is the whole `module.exports`) gets an object as the default, not the function, and gets the function by its name and calls it; TypeScript compiles a CommonJS file that imports them by name.
- Each prop filter answers for its platform (`tabIndex`, `tabindex`, `testID` true, `variant` false), and `@umber-style/is-prop-valid` alone does not resolve.
- The `react-server` condition gives the server build of the React binding (`useTheme` and `readTheme`, no `ThemeContext`), and under the `react-native` condition `umber-style/react-hybrid` is the React Native binding.
- The bindings, the platform packages and the umbrella share one copy of `@umber-style/core`, and only one is installed.
- Each platform package installs alone, with its framework, and brings no binding of another platform and one copy of the core.
- A `declare module` of `Theme` through `umber-style/react-hybrid`, `react-hybrid-umber`, `umber-style/react`, `react-umber` or `@umber-style/react` types `useTheme` and `styled` from the packed declarations.
- `@umber-style/css` makes a class whose rule is in its cache, and its `create-instance` makes a class with its own key.
- The default style configured with the plugin of `@umber-style/rtl` writes both directions of a class under `:where(:dir())`, with the fallback rule for a browser without it.
- `vite build` with the packed `@umber-style/vite-react`, and with the packed `@umber-style/vite-vue`, in the config of a small app writes the class of a styled component to its CSS file and registers it, and TypeScript compiles that config.
- `next build` with the packed `@umber-style/turbopack-next` in the config of a small app writes the class of a styled component to a CSS file and leaves it out of the HTML.
- `vite` is an optional peer of `@umber-style/turbopack-next` ([#417](https://github.com/soroush-tech/umber-style/issues/417)): with npm and with pnpm, a Next.js app without it installs no Vite and builds with `/runtime` alone, `next build` with `withUmber` stops and says to add it, and with it added the app compiles.
- `nuxt build` of a small app with the packed `@umber-style/nuxt` and `compile` serves a page whose first HTML has the class of a component, its CSS file and the theme script; with `compile` off and no `@umber-style/vite-vue` installed the build passes, and with `compile` on it stops and says what to add.
- A styled component renders on the server with a class, and the cache holds its CSS.
- A styled component over a cache of `@umber-style/cache` renders, and `renderStylesToString` of `@umber-style/server` puts its `<style data-umber>` elements first.
- TypeScript resolves the declarations of every entry under `moduleResolution` `bundler` and `node16`, with `skipLibCheck` off, including a styled component with a typed theme.
- Every entry of every package exports each type of the core that its declarations name (`scripts/public-types.mjs`), so a library that depends on one binding alone can hand its APIs on as values.
- An older patch of the same minor works on the newly packed core ([#116](https://github.com/soroush-tech/umber-style/issues/116)). From 0.11.3 the siblings are pinned exactly, so the install of an older patch of a binding brings its own core, and nothing in the family can mix versions. The step still matters: an app, or a library that pins another patch of the core, can hold two copies (the bindings of 0.11.2 and below took the newest core of their minor through a caret, and `@umber-style/react@0.11.2` still does), and a core must work under the bindings of the minor at or below it. The rule is that a patch only adds to the internal entry of the core (`@umber-style/core/internal`): it does not change a signature or a shape the bindings of the same minor at or below it pass or read, because they are not released with it (0.9.3 changed the arguments of `createLazyStyled`, and `@umber-style/react@0.9.2` threw when it loaded). The test enforces it: it installs the previous patch of the same minor from npm (the highest lower stable patch) of `@umber-style/react`, `@umber-style/react-native`, `@umber-style/vue`, `@umber-style/cache` and `@umber-style/server`, with the packed core forced under them by npm `overrides` (they pin their own core exactly, or took the newest through a caret), and checks that a styled component is defined, renders on the server and gets its class; then it loads the packed core and the previous patch's core in one app, checks that both render and that the development warning names both versions. On the first version of a minor (`x.y.0`) there is no such patch, a minor may change the internal entry, and the test prints a `skip` line saying so. To try it against two releases, run `SMOKE_CORE_VERSION=0.9.3 SMOKE_PREVIOUS_VERSION=0.9.2 node scripts/smoke-packed.mjs` (the core from npm at the first version, the previous one for every package): it fails with `TypeError: Cannot read properties of undefined (reading 'options')`; with `0.10.1` and `0.10.0` it passes.
- The register chain of `fixtures/register-bridge` builds over the tarballs: its styling and design-system layers emit their declarations, and its app reads its registered themes, or the built-in theme of the design-system layer when it registers none, by every API.

Node cannot load `react-native`, so the test installs a small stand-in with the two values the binding imports. It removes its temporary folder, unless it is given `--keep`, and needs the network for npm.

## Once per repository

- The `cd-packages` environment (Settings, Environments, Deployment branches) must allow the branches that alphas come from, such as `feat/*` and `fix/*`. With `main` alone, every alpha from a branch is blocked before it starts.
- Each package has a trusted publisher on npm for `soroush-tech/umber-style`, workflow `cd-packages.yml`, environment `cd-packages`.
- A new package under `packages/` appears in the workflow's `package` list after `pnpm gen:publish-options`, which CI and the pre-commit hook check.
- A package's first version on npm becomes `latest` whatever its tag, so a new package gets a real `0.0.0` placeholder, published by hand with `pnpm placeholder <name>`, before its first prerelease: a staged or pending placeholder is not enough. The workflow refuses a prerelease for a package that has no release on `latest`.
- `pnpm placeholder <name...> [--otp <code>] [--dry-run]` publishes that placeholder for every name that is free on npm, skips a name that is taken (and says at which version), and exits non-zero if any failed. `--dry-run` packs without publishing. After a real publish of an `@umber-style/*` name, set up its trusted publisher on npm (organization soroush-tech, repository umber-style, workflow `cd-packages.yml`, environment `cd-packages`).
- When `latest` already points at a prerelease, publish `0.0.0` for the package (a plain publish puts it on `latest`), then run the workflow again: a version already on npm is skipped.

## Limits

- The workflow is not run by CI: it runs when a release is dispatched (it has published every release since 0.4.0), so a change to it is first proven by the next dispatch. What is checked before is its pieces: `scripts/prerelease-versions.mjs --plan` and `--dry-run`, `pnpm check:versions`, the build, and the packed-tarball test. The shape of `prepare`, `publish` and `finish` (#139) is first proven by the dispatch of `0.11.2-alpha.2`.
- The packages of one wave reach npm in any order, minutes apart: until the last one lands, a package can depend on a sibling at a version that is not on npm yet, and an install of it fails. On `stable` the core is published first, so this concerns the other siblings (`@umber-style/cache` for the bindings, `@umber-style/react` for `@umber-style/styled`), not the core.
- Each publish job is a deployment to the `cd-packages` environment: if the environment ever asks for a reviewer, every job of the run waits for one.
- The first release of each package is `0.1.0`. The names existed on npm as `0.0.0` placeholders, which `latest` points to until the first stable release.
- Trusted Publishing needs npm CLI 11.5.1 or later and Node 22.14.0 or later, according to the [npm documentation](https://docs.npmjs.com/trusted-publishers). The workflow checks the first and installs the newest 11.x when the one that came with Node is older. The same page names a higher version, 11.21.0, for managing dist-tags with `npm dist-tag`; the workflow does not call that command.
- The packed-tarball test runs the React Native binding against a stand-in, so the types of the real `react-native` are checked only by the workspace typecheck, and the binding has run in a real app on iOS only (an Expo example on an iPhone), not on Android.
- Stable releases could later go through npm's staged publishing. The workflow does not use it.
- The `bench-report` job runs in GitHub Actions after each release, through bench-action in report-only mode; its report is appended to the GitHub Release (seen on `@umber-style/core@0.8.0`).
- The previous-patch check reads the packages from npm, so it needs the network and sees only what the first server render of a styled component and the warning of two copies show: a break in another API of an older binding is not caught by it.
