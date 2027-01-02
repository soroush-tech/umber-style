# Packages

Conventions for everything under `packages/` - the workspace's code. UmberStyle is a styling engine
(`core`) with one thin binding per platform (`react`, `react-native`, `vue`) one package for each platform
(`react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber`) that re-exports the binding with what goes beside it, and an umbrella
(`umber-style`) that re-exports those. Five packages build on `core` with no framework: `css`
(class names with no theme), `cache` (the cache that server-rendering set-ups read and wrap),
`server` (the CSS of one page as chunks) and `rtl` (the plugin of `configure` that writes both directions of a
class under `:dir()`) and `motion` (easing values and the builders of animations, transitions, timelines and triggers). `is-prop-valid` depends on nothing: one prop filter for each
platform, which the React binding uses as its default. `next` is `StyleRegistry` of the Next.js App Router, over `react`, and `/cookie`, the theme cookies of a request over `server`: its home (`turbopack-next` also has `next` as a peer) (`@umber-style/react/next` holds a component that throws and names it; no platform package and not `umber-style` holds anything of Next.js). `styled` is a legacy entry for React that gives the
`styled` of `react` as a default export. `vite-react` and `vite-vue` are the Vite plugins that write the static classes of styled components to CSS files, and `turbopack-next` does the same for `next build` with Turbopack, all built on `compiler`, the private package that holds what knows no framework. `nuxt` is the Nuxt module of the Vue binding (in no platform package and not in `umber-style`, as `next` is). `eslint-plugin` is the published lint plugin for apps that use UmberStyle (ESLint and oxlint). `eslint-config` is the private lint config they share. Each
folder is its own pnpm package, globbed by `packages/*` in `pnpm-workspace.yaml` and consumed by the
other packages via `workspace:*`.

---

## What belongs here

A package is justified only when it is (a) reused by more than one member, or (b) intended to be
published on its own. Until then, keep the code where it is used - don't pre-extract.

- `core` has no framework in it. A binding that needs logic a second binding also needs moves that
  logic into `core`.
- A binding is thin: it adapts the engine to one platform and keeps the shared names.
- The umbrella and the four platform packages hold no logic, only re-exports and the tests that prove the
  bindings agree. The build plugins (`vite-react`, `vite-vue`, `turbopack-next`) and `nuxt` are in none of them.

---

## Folder structure

The folder is the package name without the `@umber-style/` scope: `core`, `cache`, `server`, `css`,
`rtl`, `motion`, `is-prop-valid`, `react`, `next`, `vite-react`, `vite-vue`, `turbopack-next`, `nuxt`, `react-native`, `vue`, `styled`, `eslint-plugin`. The unscoped package `umber-style` lives in `packages/umber-style`. A private tooling package
follows the same rule (`@umber-style/eslint-config` is `packages/eslint-config`, `@umber-style/compiler` is
`packages/compiler`, `@umber-style/docs-registry` is `packages/docs-registry`).

```
packages/
  package-name/
    src/
      index.ts            <- single entry: the public API + its exported types
      index.test.ts       <- co-located unit tests (100% coverage - required)
      index.md            <- the sidecar of index.ts: the model of the file (see "Sidecars")
    package.json
    tsconfig.json         <- bundler resolution, noEmit; NOT in the root solution
    .oxlintrc.json        <- extends @umber-style/eslint-config's base (or React layer) + env
    vitest.config.ts      <- v8 coverage, reporter ['text', 'lcov'], 100% thresholds (.js in eslint-config)
    tsdown.config.ts      <- the build of a publishable package
    README.md             <- its page on npm: about 100 lines, generated regions between hand-written lines
    LICENSE               <- publishable packages only
```

Keep the **public API in `index.ts`**; extract internal helpers into sibling modules with co-located
`*.test.ts` once the entry file grows unwieldy - don't pre-split a small, well-factored file. Each
source file, the entry and every sibling module, has its sidecar next to it (`cache.ts`, `cache.test.ts`,
`cache.md`).

---

## Source layout

The `src` of `core`, `react`, `react-native` and `vue` is organised by concern, and `pnpm check:structure`
keeps it so ([#95](https://github.com/soroush-tech/umber-style/issues/95)). The other packages are small
enough to stay flat.

- **Folders by concern.** A file lives in the folder of what it is for (`core/src/cache/`,
  `react/src/theme/`), not next to every other file of the package.
- **An `index.ts` per folder.** It re-exports the names other folders use; the rest of the folder stays
  private to it.
- **A `README.md` per folder.** What the folder is for, and its files in one table.
- **Sidecars and tests next to each file.** `cache.ts` has `cache.md` and `cache.test.ts` beside it, as
  in a flat `src`.
- **A `.server.ts` file stays next to its client twin**, in the same folder.
- **The entries stay at the root of `src`.** `index.ts` and the other files an `exports` entry points at
  are not in a folder, and the root has no `index.ts` or `README.md` of a folder's kind to keep.
- **Two import rules.** Across folders, a file imports through the folder's `index.ts`. Inside a folder, a
  file imports its neighbour directly and never the folder's own `index.ts`. Folders do not import one
  another in a cycle.
- **About 500 lines for a source file.** Tests, specs, benches and declarations are exempt. A longer file
  is split by concern, in its own commit apart from the move of files, with no change of behaviour.

`pnpm check:structure` (`scripts/check-structure.mjs`, run by the pre-commit hook and the `lint` job of
CI) fails on:

- a source file over 500 lines under `src` of those four packages;
- a file that imports the `index.ts` of its own folder (the root of `src`, and the files named `index.*`
  of a folder with their tests, are exempt);
- an import cycle between folders;
- a folder under `src` with no `index.ts` or no `README.md` (the root of `src` is exempt);
- a path named in `docs/` or in a sidecar, in a code span that starts at a folder of the repository
  (`packages/...`), that does not exist; a path git ignores (a build output) is not checked.

The length rule is an error. Files that were over the limit when the guard was added are listed with
their line counts in `scripts/check-structure.baseline.json`: such a file may not grow, a file that is
not listed may not pass 500 lines, and an entry whose file is down to 500 lines or less (or is gone)
fails the check until the entry is removed, so the list only shrinks.

---

## Naming & scope

- The engine and the bindings are scoped **`@umber-style/*`**; the umbrella is the unscoped
  **`umber-style`**, and the package of each platform is unscoped too: **`react-umber`**, **`vue-umber`**,
  **`react-native-umber`** and **`react-hybrid-umber`**, each in the folder of its name.
- The folder, the package name and the Codecov flag agree: the flag is the folder name.

---

## Exports

- Internal consumption is **TypeScript source**: `exports: { ".": "./src/index.ts" }`, consumed under
  `moduleResolution: bundler` via `workspace:*`. **No `paths` alias, no build step** for internal use.
- A package whose API is one function may export it as the default export of its entry or of a
  subpath (`@umber-style/cache`, `@umber-style/server/create-instance`,
  `@umber-style/css/create-instance`, `@umber-style/is-prop-valid/react`, `/vue` and `/react-native`, and
  `@umber-style/styled`). An entry with a default export also exports that value by name, the same
  function (`createCache`, `createInstance`, `isPropValid`, `styled`): a library that is an ES module
  package and ships a CommonJS build reaches our CommonJS file through Node's interop, where the default
  is the whole `module.exports`, so it imports by name. `scripts/smoke-packed.mjs` lists these entries in
  `NAMED_DEFAULTS`. A package with no root entry exports only its subpaths
  (`server` has `./create-instance` and `./cookie` and no `.`; `is-prop-valid` has `./react`, `./vue` and
  `./react-native`, and no `main`, `module` or `types` either, so that its bare name does not resolve).
- A binding that has a server build adds the `react-server` condition ahead of `default`. Each platform
  package re-exports its binding at its root and `motion`, `rtl`, `is-prop-valid` and the testing entry as
  subpaths (`/motion` is the root of motion; the hooks of a platform are `/motion/hooks`, and each hook is also `/motion/hooks/<hook>`). The umbrella
  re-exports each platform package as a subpath (`umber-style/react`, `umber-style/react-native`,
  `umber-style/vue`), and `umber-style/react-hybrid` is the one source for the web and React Native (the
  conditions and the shared types are `react-hybrid-umber`'s). It
  groups its paths by platform, `umber-style/<platform>/*` for `react`, `vue`, `react-native` and `react-hybrid`,
  each mirroring its platform package one to one, and has no other path: a new entry of a platform package gets its
  path in the umbrella. `is-prop-valid` has a default export, so its paths are in `NAMED_DEFAULTS` too.
- A test entry: the core has `@umber-style/core/testing` (`resetForTests`, which clears the one
  configuration of the program and throws in production), and each binding re-exports it as its own
  `./testing` (`@umber-style/react/testing`, `@umber-style/react-native/testing`,
  `@umber-style/vue/testing`). A new entry is a line in each of: the `exports`
  map and `publishConfig.exports`, the `entry` of `tsdown.config.ts`, `ENTRIES` (and `SECONDARY_ENTRIES`
  when its declarations name no type of the core) in `scripts/smoke-packed.mjs`, and a sidecar.
- Export supporting **types as named** exports next to the values they describe.

---

## Publishing

Every package but `compiler`, `docs-registry` and `eslint-config` is publishable (`core`, `cache`, `server`, `css`, `rtl`, `motion`, `is-prop-valid`, `react`,
`next`, `vite-react`, `vite-vue`, `turbopack-next`, `nuxt`, `react-native`, `vue`, `react-hybrid`, `styled`, `eslint-plugin`, `react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber`, `umber-style`); `compiler`, `docs-registry` and `eslint-config` stay `"private": true` and are never built by themselves. Internal-only packages consume source directly. A publishable package that uses the code of a private one lists it as a `devDependency`, so its build bundles it, and lists what that code imports among its own `dependencies` and peers (`vite-react`, `vite-vue` and `turbopack-next` with `compiler`). A
publishable package has:

- No `private`; a `description`, `keywords`, `files: ["dist", "release-notes"]`, `license`, `author`, `homepage`,
  `repository` (with `directory`) and `bugs`, and a `LICENSE` file. `homepage` is the index of the
  documentation on GitHub, `https://github.com/soroush-tech/umber-style/blob/main/docs/README.md`, until
  a documentation site exists.
- `repository.url` is this repo - `git+https://github.com/soroush-tech/umber-style.git` - and `bugs.url`
  its issues. npm verifies a publish's provenance against `repository.url` and refuses one that names
  another repo.
- Build with **tsdown** (`format: ['esm', 'cjs']`, `dts: true`) -> `dist/`, with `pnpm build` (the root
  script builds every package under `packages/`). tsdown emits declarations via Oxc/Rolldown and does **not** inject the
  deprecated `baseUrl` that breaks `.d.ts`. One entry in the config for each file an export points at:
  `react` has `index` and `index.server` (the `react-server` condition), and `umber-style` has one entry
  for the code of each subpath and one for the declarations of `umber-style/react-hybrid` (`shared`,
  `shared.server`), because its code and its types come from different files. `react` and
  `react-native` build unbundled so the `'use client'` directive of the module that holds the theme
  context stays on that module.
- `nuxt` has two builds in its `tsdown.config.ts`: the module (`index`, ES module and CommonJS) and the
  files of `src/runtime/`, which are no entry of the package. The module gives Nuxt their paths and the build
  of the app bundles them, so each is one ES module with a `.js` and a `.d.ts` name, which a path with no
  extension finds. The modules they import that only the app has (`#...`, `virtual:...`) stay imports.
- An entry whose API is a default export sets **`outputOptions: { exports: 'named' }`** and **`dts: { cjsDefault: false }`** (`cache`,
  `server`, `css`, `is-prop-valid`): the
  CommonJS build then keeps it as `exports.default`, as its declarations (`export default`) say,
  where the default would make the function `module.exports` itself and a typed `require` would not
  match it. `pnpm smoke:packed` checks `default` from `require` and the types under `node16` from a
  CommonJS file.
- Keep `exports -> ./src/index.ts` for the workspace, and use **`publishConfig`** to swap
  `exports`/`main`/`module`/`types` to `dist/` **only on publish** - so the workspace keeps consuming
  source while npm gets compiled output:

  ```jsonc
  "exports": { ".": "./src/index.ts" },
  "publishConfig": {
    "access": "public",
    "exports": { ".": { "import": { "types": "./dist/index.d.mts", "default": "./dist/index.mjs" },
                        "require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" } } },
    "main": "./dist/index.cjs", "module": "./dist/index.mjs", "types": "./dist/index.d.mts"
  }
  ```

- Declare the host framework as a **`peerDependency`** (`react`, `react-native`, `vue`); never bundle
  the peer. Every framework peer of a binding is **optional** (`peerDependenciesMeta`): npm 7+ and pnpm install a required peer of every package in the tree, so a required `vue` would put Vue in a React app, and `optional` applies only to the package that declares it. Each platform package lists the ones of its platform the same way, and the umbrella lists none. A new binding follows the same rule.
- **`umber-style` has no `dependencies`:** `react-umber`, `vue-umber`, `react-native-umber` and `react-hybrid-umber` are
  its optional peers (`workspace:*`, published as the exact version), and its `devDependencies` for its own tests. An
  app installs `umber-style` with the package of its platform, whose own peers name the frameworks, so
  `umber-style` declares none. It has no root entry, and nothing of Next.js.
- `@umber-style/core` is a `dependency` of every other publishable package but `styled`,
  `is-prop-valid` and `umber-style`, never bundled into them: one engine is shared. `styled` depends on
  `@umber-style/react` alone, which brings the core; `react` depends on `is-prop-valid` too, and `react`,
  `react-native` and `vue` on `cache`, whose `createCache` they re-export.
- A sibling in `dependencies`, `optionalDependencies` or `peerDependencies` (optional peers included) is declared
  **`workspace:*`**, which pnpm publishes as the exact version of the sibling, on every channel: a
  package never takes another version of a sibling through a range, so an app, or a library that pins
  the core exactly, gets one copy of it. The family is released together at one version, so a patch of
  one package is a patch of all. `pnpm check:versions` and `pnpm smoke:packed` fail on any other form,
  and `smoke:packed` checks that the packed `package.json` holds the exact version, with no `^` or `~`.
  A `devDependency` on a sibling is `workspace:*` too. An alpha or rc needs no rewrite of the ranges:
  `scripts/prerelease-versions.mjs` writes the prerelease version to every package of the run in its
  checkout, and `workspace:*` resolves to it.
  `csstype` is a dependency of `core` because its declarations name it.
- Keep every export condition of the source exports in `publishConfig.exports`, each split into
  `import` and `require` with their own `types`. The order of the conditions is part of the meaning
  (`react-server` before `react-native` before the default).
- A peer on a **sibling package** (none has one today) follows the same rule, `workspace:*`: pnpm
  freezes it to the sibling's exact version at publish time.
- `prepack` and `postpack`: `node ../../scripts/pack-manifest.mjs strip` and `restore`. The packed `package.json` has no `devDependencies`: a consumer never installs them, and they name `@umber-style/eslint-config`, a private package that is not on npm (the manifest is kept as `package.json.orig` while packing, then put back). A tarball holds `dist`, `LICENSE`, `README.md`, `release-notes/` and `package.json`; `pnpm smoke:packed` checks it.
- `prepublishOnly: pnpm build`; verify the tarball with `pnpm pack` before publishing: `pnpm smoke:packed`
  does it for every publishable package (see [Releasing](../docs/releasing.md)).

### Releasing to npm - always via pnpm, never `npm publish`

The `publishConfig` -> `dist` swap above is a **pnpm feature**. `pnpm pack` / `pnpm publish` rewrite the
top-level `exports`/`main`/`module`/`types` to the `dist` targets before packing. **`npm publish` does
not** - it ships the raw `exports: "./src/index.ts"`, but the tarball only contains `dist`, so every
consumer's `import` fails. Release through the `cd-packages.yml` workflow: manual dispatch, a `package`
and a `channel` (`alpha`, `rc`, `stable`), npm Trusted Publishing, and `pnpm publish` underneath, so the
swap is always applied and there is no long-lived token. [Releasing](../docs/releasing.md) has the
channels, the order of the packages and how to verify a published tarball. Every package has
`release-notes/<version>.md`, which the workflow and `pnpm check:release-notes` require.
`pnpm check:versions` fails when the publishable packages do not carry one version, when `CORE_VERSION`
differs from it, or when a sibling is not declared as above; the pre-commit hook, CI and the workflow
(before anything is published) run it.

---

## Testing - 100% coverage, no exceptions

**Every package must have 100% test coverage** (statements, branches, functions, lines), with no
coverage-ignore comments.

- Co-locate `index.test.ts` next to `src/index.ts`; vitest with v8 coverage.
- Every package ships a `vitest.config.ts` (`vitest.config.js` in `eslint-config`) with `coverage.reporter: ['text', 'lcov']` (v8 provider,
  `thresholds: { 100: true }`). The `lcov` reporter is **required** - CI reads each package's
  `coverage/lcov.info` to rewrite `SF:` paths and upload to Codecov.
- Each package exposes `test` and `test:coverage` scripts; the root aggregates with
  `pnpm -r test:coverage`.
- **Register the package with Codecov** by running `pnpm gen:publish-options`: it regenerates every
  package's flag and component in [`.codecov.yml`](../.codecov.yml), the "Affected area" lists of the
  issue forms and the allowlist of `label-area.yml`. The pre-commit hook and CI run it with `--check`.
  Flag name == component id == directory name.
- **Which tier a test goes in** (see [Testing](../docs/testing.md)): a check of text, names or insertion is a unit test (`*.test.ts(x)`, counted by coverage). A check that only a browser can settle - which rule wins, a computed value, a transition - is a `*.browser.test.ts(x)`, run by the package's `test:browser` script (a `vitest.browser.config.ts` of its own, headless Chromium, Firefox and WebKit through Playwright, `playwright` pinned to one exact version across packages) and not counted by coverage. A check of a built app belongs in `e2e/`, against a fixture in `fixtures/`, not in a package.
- Code a test environment cannot run is isolated behind an injectable input or a stand-in: the React
  Native binding's one platform import resolves to `vitest.react-native.ts` in tests.

---

## Licensing

- A **publishable** (non-`private`) package **must** declare a `license` field and ship a `LICENSE`
  file.
- **Private** packages carry the `license` field, but get no `LICENSE` copy while they are `private`.

---

## Documentation

Guides live once, organised by topic, in [`docs/`](../docs/README.md) at the repository root, and are
written for all platforms together. The reference of each public API lives beside its code.

- A guide goes in the page of `docs/` for its topic, written once. A package gets no `docs/` folder of
  its own and no conventions file.
- **The reference of an API** is two files in the `src` of its package, `<Name>.docs.md` and
  `<Name>.demo.mdx`; see "Reference pages" below.
- Every code example in `docs/` and in a reference page is verified against the code: compiled, run, or copied from a passing
  test. A page ends with a "Limits" section for what is not checked or not observed.
- The package `README.md` is its page on npm: about 100 lines with what the package is and why, the
  install line, an example for each platform it supports, its API at a glance, its limits and links
  into `docs/`. It states nothing `docs/` does not, and it is not where a feature is documented. Its
  code is copied from regions of passing tests in `packages/umber-style/readme-examples/`
  (`<package>.<platform>.test.ts(x)`, the example at the top level of the file between
  `// readme start` and `// readme end`, or `// readme:<name> start`), and its tables and limits from
  sections of `docs/` or of a `.docs.md`, or from regions between `<!-- readme:<name> start -->` and
  `<!-- readme:<name> end -->`, by `pnpm gen:readmes` between `<!-- gen:readme -->` markers; the
  pre-commit hook and the CI lint job run it with `--check`. Its links are absolute GitHub URLs to
  `main`, checked by `pnpm check:docs`, and a change to a README alone does not call for a release
  (`pnpm check:release-notes`).

### Reference pages

- **One page for each public API**, names that belong together sharing it. Every value and type that
  an entry exports is on exactly one page.
- **`<Name>.docs.md`:** `# Title`, an intro, `## API` (what each name takes and does, and the types),
  `## Examples`, and `## Limits` last where there are limits. It names every export of its page.
  The two parts stand alone: `## API` has the signature (in a `text` fence), each option or parameter
  with its default, what is returned and what throws; `## Examples` has only the examples, each after
  a sentence that says what it shows.
- **`<Name>.demo.mdx`:** the same title and the live demos: a fenced block marked `live`
  (` ```tsx live `), with its imports and a default export (a React or a Vue component). The tests of
  the package run each one: `src/demos.docs.test.ts` calls `readDemoPages` and `runDemo` of `@umber-style/docs-registry/run-demos`, and
  `vitest.config.ts` has the `liveDemos` plugin of that package. A page with nothing to run in a web page
  (React Native alone, a server, types) says so and is `isLive: false` in the registry.
- **The route is the import path:** `/motion/spring/` for a page of the root entry, `/motion/react/`
  for the page of another entry, which is named after it (`react.docs.md`).
- **A name exported again** by another package (`alpha` of the core from `@umber-style/react`) has no page
  of its own: the page of the package it comes from lists it in `also`. `./internal` entries have no pages.
- **The registry:** add the page to the list of its package in `packages/docs-registry/src/pages/`. Its test fails on
  an export with no page, a file with no record, an example that is in no test, and a page that names a
  test file or links to itself.
- **A package that only exports others again** (the platform packages, `umber-style`) has no pages: each of
  its entries is a record in `packages/docs-registry/src/reexports.ts`, and its source is only
  `export ... from` statements of documented entries, which the test checks.
- **Not a sidecar:** a `.docs.md` is for the people who use the package and follows the rules of
  `docs/`; the sidecar `<Name>.md` of a source file stays for whoever changes it.
- **Not published:** `files` of a package is `dist` and `release-notes`.

### Sidecars

The one kind of writing that does live in a package is the sidecar: every source file has a sibling
`.md` of the same name, written in the same change as the code (`AGENTS.md`, guidelines 7 and 8).
`docs/` is for the people who use the packages; a sidecar is for whoever changes the file.

- **One for each source file:** `src/cache/cache.ts` has `src/cache/cache.md`; `src/styled/styledParts.ts` has
  `src/styled/styledParts.md`. The same holds for a `.tsx` file, and for a script in `scripts/`.
- **What it holds:** what the file is for, the shape of the data it works on, the invariants it keeps,
  what was decided and what was rejected. Not the signatures: the comments in the code say what each
  function does, and a sidecar that repeats them drifts from them.
- **A document and a graph:** it opens with what the file does and why it exists, and it holds a graph
  of the logic as a `mermaid` block: the path of the data through the file, the decisions and what each
  one leads to.
- **It changes with the code:** a commit that changes behaviour and leaves the sidecar describing the old
  behaviour is incomplete. A sidecar that is wrong and cannot be rewritten now is deleted, not left.
- **A change to what a sidecar describes stops and asks:** the behaviour as it is, what it would become
  and why, before it is written, and again after, for the owner to see it work.
- **No sidecar for:** tests and specs (`*.test.ts(x)`, `*.spec.ts(x)`, `*.bench.ts`), generated output
  (`dist/`, `coverage/`, `*.d.ts`), and config (`tsdown.config.ts`, `vitest.config.ts`, set-up files,
  stubs).
- **It is not published:** a package's `files` is `dist` and `release-notes`, so a sidecar in `src/` never reaches a
  tarball. Do not add `src` to `files`.
- **It follows the rules of the repository:** no library names, ASCII punctuation, and any code in it is
  copied from the file or from a passing test.

---

## Linting & types

- Each package gets a minimal `.oxlintrc.json` extending one of the two configs in
  `packages/eslint-config/` - `.oxlintrc.json` (base) or `.oxlintrc.react.json` - plus its own `env`
  (node, browser). Packages that ship no React (`core`, `vue`) extend the base; the React bindings and
  the umbrella extend the React layer. The React plugins are declared once in `eslint-config`, not per
  package.
- `tsconfig.json` uses bundler resolution and `noEmit`. The packages are typechecked in isolation via
  `pnpm -r typecheck`.
