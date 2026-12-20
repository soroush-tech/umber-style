# index.ts

## What it does

The entry of `@umber-style/eslint-plugin`: the plugin object, and nothing else. It is the default export
and the named export `plugin`, and it is the one file that both tools load: ESLint takes it as a
flat-config plugin (`plugins: { 'umber-style': plugin }`), and oxlint takes it through `jsPlugins`, by
the package name. It has no dependency and no type information: a rule reads the syntax tree of one file.

- `meta` names the plugin as the package, at the version of `package.json` (read at build time: the JSON
  is bundled, so the shipped file has no `import` of it).
- `rules` is the table of the rules, by name. Each rule is one file, made
  with `createRule`, and added here (and to a config, if it has one).
- `configs` has `recommended` and `strict`, flat configs that register the plugin under `umber-style` and turn
  on rules as `umber-style/<rule>`. `strict` holds every rule of `recommended`, then its own (`prefer-style-value`, `no-inline-style`).

It also re-exports `createRule` and `isUmberSource`, the helpers the rules are written with, so a
third-party rule can follow the same conventions.

## Why it exists

The engine only warns in development about what a linter can see where the code is written, and the docs
describe patterns that cost. One package gives the same rules to ESLint and to oxlint, written once, with
the shape both load: a plain object with `meta`, `rules` and `configs`.

## The data

The oxlint preset (`oxlint.json`, at the root of the package, and copied into `dist` by the build; the export `./oxlint.json` maps to it, but `extends` of oxlint takes a file path, so a project writes `node_modules/@umber-style/eslint-plugin/dist/oxlint.json`) is
the oxlint twin of `configs.recommended`: the same prefix in `jsPlugins` (`{ name: 'umber-style', specifier:
'@umber-style/eslint-plugin' }`) and the same `rules`. The two lists, rules and severities, are kept equal by `index.test.ts`, which
fails when a rule is added to one and not to the other. `loading.test.ts` builds the package into a
`node_modules` of a temporary project and runs both tools on it: ESLint on the configs (and its fix to the end), oxlint through
the preset by the package name, on one fixture for each rule (the report ids, and the fix of `prefer-unit-helpers`).

```mermaid
flowchart TD
  rules["rules: one file for each, made with createRule"] --> plugin["plugin: meta, rules, configs"]
  plugin --> recommended["configs.recommended: plugins + rules"]
  recommended --> strict["configs.strict: recommended's rules + its own"]
  plugin --> eslint["ESLint: plugins umber-style"]
  recommended --> preset["oxlint.json: jsPlugins + the same rules"]
  preset --> oxlint["oxlint: extends the preset"]
  plugin --> oxlint
```

## Decisions

- **One default export, and the same object by name.** A flat config imports the plugin as a default, and
  the CommonJS build reaches it through `exports.default`: both names are there.
- **The preset is a JSON file, not a config of code.** oxlint takes a path in `extends`, and a JSON file
  needs no loader. The plugin is named by the package, not by a path, so the preset is the same wherever
  the package is installed: oxlint resolves it as Node does, through the package's own `exports`.
- **One preset, for `recommended`.** A project that wants `strict` under oxlint adds the rules of `strict` to its own `rules`.
