# createPlugin.ts

## What it does

It holds the table of the rules and the lists of `recommended` and `strict`, and builds a plugin of them:

- `assemblePlugin(metaName, prefix, rules)` is the object both tools load: `meta` (the name, at the version of
  `package.json`), `rules`, and `configs.recommended` and `configs.strict`, flat configs that register the plugin
  under `prefix` and turn rules on as `<prefix>/<rule>`. `strict` holds every rule of `recommended`, then its own
  (`prefer-style-value`, `no-inline-style`).
- `createPlugin({ name, sources })` is the same plugin under `name` (`meta.name` and the prefix), with `sources`
  built into every rule (#286).

Each rule is one file, made with `createRule`, and added to the table here (and to a list, if it has one).

## Why it exists

A library that re-exports UmberStyle can give its users the rules ready to use. The `sources` setting is not
enough for that: oxlint does not pass the `settings` of an extended config to a JS plugin (#274), so each user
would list the modules. A plugin with the list in its code needs no settings in either tool.

## The logic

```mermaid
flowchart TD
  options["name, sources"] --> wrap["each rule: create(withSources(context, sources))"]
  wrap --> assemble["assemblePlugin(name, name, rules)"]
  wrap --> run["a rule reads context.settings"]
  run --> merged["umber-style.sources = built-in sources + those of the config"]
  merged --> match["isUmberSource: UmberStyle's packages, or one of the list"]
```

## Decisions

- **UmberStyle's packages stay matched.** `sources` adds to them, so a file that imports from both the library
  and UmberStyle is covered by the library's plugin alone. An app with both plugins on gets each finding twice.
- **The settings are still read.** The `sources` of the config are added to the built-in ones, and `realParts`
  is as the config has it. The key stays `umber-style`, whatever the name of the plugin.
- **The sources reach a rule through its context**, so no rule knows whether it is in a created plugin. The
  context a rule gets is a proxy: `settings` is the merged one, and every other member is read from the real
  context, with it as `this`. ESLint and oxlint make their contexts differently (frozen objects, getters on a
  prototype), and a copy or an inheriting object would depend on which.
- **No preset is made here.** A preset of oxlint names the plugin by the package that holds it, which this
  function does not know. The library writes its `oxlint.json` from `configs.recommended.rules`, which are
  already `<name>/<rule>` (`docs/linting.md`).
- **Messages and documentation links are the same.** No message of a rule needs the name of the library, and
  the link of a rule goes to its section of `docs/linting.md`.
