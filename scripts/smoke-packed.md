# smoke-packed.mjs

## What it does

Packs each publishable package with `pnpm pack`, inspects every tarball, installs all of them together
into a temporary folder outside the workspace with npm, and checks from there that the packages work as
npm hands them out. It checks the contents of the tarballs, that every entry loads with `import` and with
`require` and gives the same names, that an entry with a default export has the same function by name and
that a CommonJS file that loads it as a bundler's Node interop does gets the function by that name, a
server render of a styled component, the animated entry of React Native (over a stand-in of the animation
library: the entry and its subpath of the umbrella are one value, and it translates a shorthand), the
Next.js registry package (`@umber-style/next`, over a stand-in of `next`: one copy of the core, and it takes the styles of a
component of `@umber-style/react`), the placeholder of `@umber-style/react/next` (rendering it throws, naming `@umber-style/next`), the lint plugin (`@umber-style/eslint-plugin`: ESLint loads it with both configs, and
oxlint loads it through its preset by the package name, from the consumer folder), the export
conditions, that every entry exports each type of the core that its declarations name (`public-types.mjs`, #108), and that TypeScript resolves the declarations. It prints `ok` or `FAIL` for each check, exits 1 if any failed, and
removes the folder unless `--keep` is given.

## Why it exists

In the workspace, packages consume source and `publishConfig` swaps in `dist` only when a tarball is made,
so a broken `exports` map, a missing file or a leftover `workspace:` range shows only after publishing.
This script finds it first. It is the `smoke:packed` script of the root `package.json` (`pnpm build &&
node scripts/smoke-packed.mjs`), run by the `build` job of `.github/workflows/ci.yml` and, before
anything reaches npm, by `.github/workflows/cd-packages.yml` after `scripts/prerelease-versions.mjs`
(a failure there publishes nothing). `docs/releasing.md` ("The packed-tarball test") describes it.

## The logic

```mermaid
flowchart TD
  s0["each sibling range in source is workspace:*"] --> dist{"every packages/dir/dist exists?"}
  dist -->|no| stop["say run pnpm build, exit 1"]
  dist -->|yes| s1["1: pnpm pack each, extract, inspect"]
  s1 --> types{"every entry exports each type of the core its declarations name?"}
  types -->|no| f0["FAIL, naming the types"]
  types -->|yes| s2["2: consumer folder: tarballs, a react-native stand-in, a react-native-reanimated stand-in, a next stand-in, npm install with overrides"]
  s2 --> one{"a nested copy of the core?"}
  one -->|yes| f1["FAIL"]
  one -->|no| s3["3: node check.mjs and check.cjs"]
  s3 --> exact{"the core's two entries export exactly their lists, umber-style the main one?"}
  exact -->|no| f2["FAIL"]
  exact -->|yes| keys["both write the exported names: compare them"]
  keys --> s3a["3a: node next.cjs, in production and in development: StyleRegistry from require renders its children, the umbrella gives the same, the placeholder of react/next throws"]
  s3a --> s3b["3b: node interop.cjs for each entry of NAMED_DEFAULTS"]
  s3b --> s4["4: conditions.mjs and conditions.cjs under none, react-server, react-native"]
  s4 --> s5["5: tsc on one tsconfig for each program"]
  s5 --> s5b["5b: the register chain: build the styling and design layers, put them in node_modules, tsc the app twice"]
  s5b --> s5c["5c: a library of inferred types, installed by pnpm from the tarballs: tsc, its declarations name the binding and not the core"]
  s5c --> s5d["5d: a React app and a Vue app, each from the tarballs with npm and with pnpm: no vue and no next in the React app, no peer line in its install, entries render, umber-style/vue fails naming vue"]
  s5d --> s5e["5e: an app of @umber-style/motion and @umber-style/react from the tarballs with pnpm, no hoisting, no umbrella: react-hybrid renders a hook; without the binding it fails naming it"]
  s5e --> s5f["5f: an app of @umber-style/motion and react alone (pnpm, no hoisting): the layout hook's subpaths load, give no props and type-check with skipLibCheck off, with and without the react-native condition, with no react-native-reanimated installed"]
  s5f --> s6["6: the previous patch of the same minor: none (x.y.0) skips; else its bindings, cache and server on the packed core, and two copies of the core in one app"]
  s6 --> s10["10: a Next.js app without vite builds with /runtime alone; withUmber stops naming vite; with vite it compiles"]
  s10 --> end1{"any FAIL?"}
  end1 -->|yes| exit1["exit 1"]
  end1 -->|no| done["print success"]
```

Step 1 checks each tarball: not private; `exports`, `main`, `module` and `types` all start with `./dist/`
and exist (a package with no `.` entry, `is-prop-valid`, has no main, module or types to check); no
`/src/` in the manifest; `LICENSE` and `README.md` present, and no relative link in the README (it would break on npm); no `workspace:` left; each sibling published
as exactly its version (`workspace:*` in the source, no `^` or `~`); nothing but `dist`, `LICENSE`, `README.md`, `release-notes`, `package.json`; `release-notes/<version>.md` of its target present (an alpha or rc ships the notes of its target: `0.21.0-alpha.0` has `0.21.0.md`); no `devDependencies` in the packed manifest and no private workspace package named in it (#263); no `.mjs`, `.cjs`, `.d.mts` or `.d.cts` file of `dist` naming one either, as the code of a private package is bundled (#364: `vite-react`, `vite-vue`, `turbopack-next` and `compiler`); and no `.mjs` file under
`dist` that no export, `main` or `module` points at (a chunk the entries share, or a module of an
unbundled build) exporting a name renamed to a minified one (`findMinifiedExports` of
`shared-exports.mjs`, #84); and for `@umber-style/react`, its client entry `dist/index.mjs` and the files
it imports take at most `REACT_CLIENT_LIMIT` bytes (55,000) before minification (`measureReachable` of
`client-size.mjs`, #102: past about 55,000 a Next.js page loads one more script); and for each source file of the package (tests excluded) whose first statement is `'use client'`, its `.mjs` and `.cjs` in the tarball exist and keep the directive (`findLostDirectives` of `client-directives.mjs`, #148: a server component of the App Router imports these files, and the fixtures, which run on source, cannot see the directive lost); for `@umber-style/motion`, an enter value holds the component of the starter under `react-server` and none without it, and `InViewStarter.mjs` and `.cjs` declare the function themselves (`findMovedFunctions`, #394: a file that only re-exports it has the directive and no client reference behind it). Step 3 loads every key of
`ENTRIES` and also checks that each entry of `NAMED_DEFAULTS` exports its default by name, the same
function, that the bindings and the umbrella hand out the very functions of one core,
that each prop filter answers for its platform, that `@umber-style/is-prop-valid` has no root entry, that
`css` writes its rule into its cache, that the engine of the default style configured with the plugin of
`@umber-style/rtl` writes both directions of a class under `:dir()` with the fallback rule, that a styled React component renders to a class with its CSS and no
`style=`, and that `@umber-style/server` puts `<style data-umber>` elements first. Step 3a3 writes
`vite-react-app/` and `vite-vue-app/` and runs `vite build` on each with the packed `@umber-style/vite-react` or
`@umber-style/vite-vue` in its config: the class of its
component is in a CSS file and in the code that registers it, and `tsc` compiles the config (with `skipLibCheck`, as
the declarations of Vite name optional packages). Step 3a4 writes `next-app/`, a folder of its own that installs the
real `next` and the tarballs it needs (the stand-in of the consumer cannot build), and runs `next build` with the
packed `@umber-style/turbopack-next`: the class of its component is in a CSS file and its rule is not in the
prerendered HTML. The fixture of the package runs it from source, so this is the only check of its built loader and
of the `import()` of its compile step in `dist`; `compile.cjs` also compiles the app with the CommonJS build and
calls the loader of each build. Step 3b runs
`interop.cjs` once for each entry of `NAMED_DEFAULTS`: it loads the entry as the helper of a bundler does
for an ES module package's CommonJS build (`__toESM(require(id), 1)`: the default is the whole
`module.exports`, the other exports read through by name), asserts that the default it gets is not a
function, calls the function by its name (renders a styled `div`, makes a cache, puts a page's tags in
front of it, makes a class, answers for a prop of the platform) and checks the answer. Step 4 runs the
condition scripts with `--conditions=react-server` and `--conditions=react-native`. Step 5 compiles
`entries.ts`, `entries.mts` and `entries.cts` (bundler, node16), `library.cts` (node16: a CommonJS file
that imports the default exports by name), `server.ts` (custom condition
`react-server`), `native.ts` (custom condition `react-native`: the shared types of `umber-style/react-hybrid`
and the web types of `umber-style/react`, which has no `react-native` condition), `strict.ts` (the strict switch of `StyleTypeOptions`), `nodom.ts` (a program with no DOM lib: the declarations of the core
name no DOM global, #130), `sharedCore.ts` (a program that imports the core alone and names `SharedStyleObject`, with `display: 'grid'` at its top level an error, #197) and `next.ts` (bundler: the props
of `StyleRegistry` with a cache of `@umber-style/cache`, from the entry and from the umbrella) with
`skipLibCheck` off. Each program that merges a module declaration has a tsconfig of its own, since a
declaration is global to its program: `bridge/app.ts` (a library merges its registry into `Register`, the
app fills it), `registered.ts` (`Register` of the core filled: the theme of every binding and of the
umbrella has the shape of the themes, and `themeClass` and `when` of each take a theme of the app),
`augmented.ts` (a theme merged into `Theme` of the core: `themeClass` and `when` of each take it, and a key
it lacks is an error), and `fallback/registered.ts` and `fallback/default.ts`, over `fallback/lib.d.ts`,
the library of `fixtures/register-bridge/lib/fallback.d.ts`, which merges `Register` and a built-in theme
into `Theme` only while no themes are registered (an app that registers its themes reads their keys and not
the library's; one that registers none reads the library's). The `themeClass` and `when` checks fail on the
declarations of 0.9.0, which wrote their theme as `{ readonly _theme?: never }`. Step 5b copies the three
layers of the register chain of `fixtures/register-bridge` (`styling`, `design`, `chain-app`, without
their `node_modules` and `dist`) into the consumer, builds the declarations of the two libraries with the
consumer's TypeScript (their own tsconfigs, `skipLibCheck` off), copies each `package.json` and `dist` into
`node_modules/@umber-fixtures/`, as an install would, and compiles the app's two programs: with its themes
registered in the design-system layer (`tsconfig.json`) and with none (`tsconfig.default.json`). A layer
that does not build fails its check and the app is not compiled. Step 5c copies `fixtures/register-bridge/inferred`
(a library that depends on the React binding alone and leaves `createCache(...)` and a `css` result to inference)
into a folder of its own, installs it with `pnpm` (the binding from its tarball, every other package of the
family overridden to its tarball), builds its declarations with `skipLibCheck` off and fails when they name
`@umber-style/core` or do not name the binding (#111). Step 5d (#201) installs `umber-style` with `react-umber` and `react-hybrid-umber` from the tarballs (every sibling overridden to its tarball) into an app with `react` and `react-dom` only, once with npm and once with pnpm, because both install the required peers of every package in the tree and `optional` in `peerDependenciesMeta` applies only to the package that declares it: it fails when `vue` or `next` is installed (npm: a folder in `node_modules`; pnpm: an entry `vue@*` or `next@*` in `node_modules/.pnpm`), when the install output has a line with `peer` or `ERESOLVE`, when `umber-style/react` or `umber-style/react-hybrid` does not render a styled component to a string with its class and no `style=`, or when importing `umber-style/vue` does not fail with an error that names `vue-umber`. The React app, which also lists `@umber-style/react` and has no `next`, loads every entry of the binding that its packed manifest lists with `import` and with `require`, and renders the `StyleRegistry` of `@umber-style/react/next`, which must throw naming `@umber-style/next`. It then installs an app with `vue` only the same way (no `react` installed) and renders a styled component of `umber-style/vue` with `vue/server-renderer`; under the isolated layout of pnpm layout this shows that the pass-through peers of the umbrella let its bindings resolve `vue`. Step 5e (#273) installs an app with pnpm and `.npmrc` `node-linker=isolated`, `hoist=false` and an empty `public-hoist-pattern`, whose dependencies are `@umber-style/motion`, `@umber-style/react`, `react` and `react-dom` (not the umbrella): `@umber-style/motion/react-hybrid` under the default condition must render a component that reads `useMotionValue` to `<p>7</p>`; the same app without `@umber-style/react` must fail to import it with an error that names `@umber-style/react`, which is what the docs tell a hybrid app to install. Step 6 (#116) asks npm for the versions of each of `react`, `react-native`, `vue`, `cache` and `server` and takes the previous patch of the same minor (`previous-patch.mjs`). With none for the core (`x.y.0`) it prints a `skip` line saying why: a minor may change the internal entry of the core. Otherwise 6a installs those previous patches from npm next to the packed core, forced over every sibling's range by npm `overrides` (the bindings of 0.11.2 and below took the newest core of their minor through a caret, and later ones pin their own exactly, so the override is what puts the packed core under them), and checks that the `styled` export of each is defined and that the React and Vue ones render on the server with their class (`css-box-root-...`), the React Native one renders over the stand-in, and the previous `cache` and `server` put a page's `<style data-umber>` tags in front of a React render. 6b makes an app that uses the packed core and depends on a local package that pins the previous patch's core exactly (so npm nests a second copy): both engines render their rules, and, with `NODE_ENV=development`, the warning of the core names both versions. A patch that changes the internal entry in a way an older binding does not take fails 6a at import (0.9.3 did: `createLazyStyled` read `definition.options` of an argument 0.9.2 passed as a target). Step 3a requires `@umber-style/next`, renders `StyleRegistry` on the server over
the stand-in of `next` (whose hook keeps its callback, which the step calls as a flush does), checks that the package and the binding resolve one core and that the registry writes the styles of a component of the binding, and requires `umber-style/react/next` for the same component; neither is
imported from an ES module, which Node cannot do for `next/navigation` (the package has no exports map). It then requires `@umber-style/react/next`, whose placeholder throws when it renders, naming `@umber-style/next`. Step 1 also checks that the packed `@umber-style/react` has no dependency and no peer on `next` (#351).

## The data

- `PACKAGES`: dir and name, in publish order (core, cache, server, css, rtl, motion, is-prop-valid, react, vite-react, vite-vue,
  turbopack-next, styled, react-native, vue, umber-style).
- `ENTRIES`: specifier -> the names that entry must export (`'@umber-style/react': ['createStyle',
  'styled', ...]`, `'@umber-style/css/create-instance': []`). For the two entries of the core the names
  are the full lists, `CORE_EXPORTS` (what apps use) and `CORE_INTERNAL_EXPORTS` (what the family
  shares): step 3 fails when either exports a name more, and when the root of `umber-style` exports
  other names than `@umber-style/core`. Step 5 imports from the internal entry a helper and a type, and
  expects an error for each from the main entry.
- `NAMED_DEFAULTS`: specifier -> the name its default export also has (`'@umber-style/cache':
  'createCache'`): `styled`, `cache`, the two `create-instance` subpaths and the three subpaths of
  `is-prop-valid`.
- The stand-in `react-native`: a small package of five values (`Appearance`, `StyleSheet`, `Dimensions`,
  `AccessibilityInfo`, and a `Pressable` that renders nothing, which the binding compares a component
  with) and their types. A value the binding imports that the stand-in lacks fails the ESM checks
  (`does not provide an export named`).
- The consumer's `overrides` map each package name to `$<name>`, so the tarballs, which name each other
  with versions npm does not hold yet, resolve to the files.

## What it guarantees

- A patch only adds to the internal entry of the core: every binding of the same minor at or below it, installed fresh, still works on it.

- It tests what npm would hand out: the packed tarball, installed in a folder with no link to the
  workspace.
- The ESM and the CJS builds export the same names and render the same HTML.
- A library whose CommonJS build reaches an entry through the Node interop gets the function by name.
  The interop gives the whole `module.exports` as the default, an object, for as long as the CommonJS
  files keep `{ __esModule: true, default }` (`exports: 'named'`, `dts.cjsDefault: false`); step 3b fails if a default becomes a
  function that way, because that is a change of what every existing `require` gets, to be made on
  purpose and said in the release notes.
- Output of a command is shown only when it fails.
- On Windows `npm`, `npx` and `pnpm` are started through a shell; the arguments are quoted with
  `JSON.stringify`.
- The temporary folder is removed in `finally`, also after an exception.

## Decisions

- A stand-in for `react-native`, because Node cannot load the real one; the real types are covered by the
  workspace typecheck.
- Relative paths for `tar`: a drive letter in an argument makes GNU tar look for a remote host.
- `workspace:*` for siblings is checked in the source, and the exact version in the tarball (no `^`, no
  `~`), on every channel (#143): a package never takes another version of a sibling through a range, so
  one copy of the core. In the release workflow it runs after `prerelease-versions.mjs`, which writes the
  version of the run to every package, and `workspace:*` is that version.
- Step 6 (#116) stays: with exact pins the install of an older patch brings its own core, so the step
  forces the packed one under the older bindings with `overrides`, and still proves that the core works
  under the bindings of its minor at or below it. It matters because an app, or a library that pins another
  patch, can hold two copies.
- Versions of `react`, `react-dom`, `vue`, `typescript` and the types are read from the devDependencies of
  the workspace packages, so the consumer uses the same ones.

- The proof of step 6 is two environment variables, for this check only: `SMOKE_CORE_VERSION` takes the core from npm at that version instead of the tarball, and `SMOKE_PREVIOUS_VERSION` makes it the previous version of every package. With them set the step never skips. `SMOKE_CORE_VERSION=0.9.3 SMOKE_PREVIOUS_VERSION=0.9.2 node scripts/smoke-packed.mjs` fails 6a with `TypeError: Cannot read properties of undefined (reading 'options')` (0.9.2 bindings on the 0.9.3 core), and `SMOKE_CORE_VERSION=0.10.1 SMOKE_PREVIOUS_VERSION=0.10.0` passes, as 0.10.1 was checked compatible. The rest of the script runs as usual over the packed tarballs.
- The interop of step 3b is written out in the script rather than produced by a bundler, so the
  consumer installs no bundler; it is the Node mode of the helper, the one a `"type": "module"` package
  gets.

## Limits

- Step 5e checks the web half of `@umber-style/motion/react-hybrid` under a strict install; its React Native half was checked with hoisting only (step 4, over the stand-ins).
- It needs the network (npm install) and a prior `pnpm build`.
- The React Native binding runs only against the stand-in, and the animated entry only against a stand-in of
  the animation library with its four functions: what the library does with the style is not checked here.
- It has no test file; the choice of the previous patch is `previous-patch.mjs`, tested in `previous-patch.test.mjs`. Step 6 needs npm to list the packages, and only checks the first server render of a styled component and the warning, not every API: a break outside `styled` of a binding is not seen.
- The register chain is compiled from a flat npm install, where a library resolves every package, so
  TypeScript names the core in the declarations of its layers there (they would build with no dependency
  on it, but they do not prove it). The strict resolution is proven by the workspace typecheck: the layers
  list no core, `skipLibCheck` is off and they fail when a declaration names it. Here the guarantee is
  the export check: every type the core would be named by is exported by the binding.
- Step 5c is the one place where strict resolution is proven for types that a library leaves to inference
  (`createCache(...)`, a `css` result), and it needs `pnpm` and the network for `typescript` and
  `@types/react`. In the workspace the fixture `fixtures/register-bridge/inferred` names the core (a linked
  package is resolved by its real path), so only the install of the tarballs says anything. Only the case with
  no `@umber-style/core` in the library is checked; the case that lists it prints the core, which is why the
  docs tell a library not to add it.
- The public-types check reads names, not types (`public-types.md`); `SECONDARY_ENTRIES` is a list of
  entry names, and a new secondary entry of a package has to be added to it.
- `tarballs` are matched to a package by "the first `.tgz` not yet used", which relies on `pnpm pack`
  writing one new file per call.

The packages of the platforms (#267). Step 7 installs each of `react-umber`, `vue-umber`, `react-native-umber` and
`react-hybrid-umber` alone and checks the bindings that come with it and that one copy of the core is installed and
loaded. Step 8 is `umber-style`, whose four packages are optional peers, with npm and with a pnpm that hoists
nothing: alone it installs nothing else of the family and warns nothing; beside the package of a platform every
path under that platform loads, builds with Vite and type-checks over one core; two platforms share one core;
without the package, what Node, Vite and TypeScript say is printed (that of TypeScript indented, so that
GitHub does not list an expected error as one of the job, #414); and so is what each package manager says of
another version of `react-umber`. Step 9 installs `@umber-style/next` beside `react-umber`, with and without
`umber-style`: one `@umber-style/react` and one `@umber-style/core`.
`@umber-style/react-hybrid` (#410) is installed alone as the packages of the platforms are, and a `Theme` extended
through it types `react-hybrid-umber` and `umber-style/react-hybrid` too. Step 10 (#417)
is `vite`, an optional peer of `@umber-style/turbopack-next`, with npm and with a pnpm that hoists nothing: an app
without it has no `vite` and no `rolldown` folder, loads `/runtime` and builds; with `withUmber` in its config
`next build` stops with the error that names `vite`, and so does the CommonJS build; with `vite` added the static
CSS is in a file.
