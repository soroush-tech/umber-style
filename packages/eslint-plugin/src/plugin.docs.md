# The lint plugin

The plugin of `@umber-style/eslint-plugin` and its two configs, for ESLint and oxlint. The set-up of each tool and the settings are in [Linting](../../../docs/linting.md).

## API

```text
import plugin, { createPlugin } from '@umber-style/eslint-plugin'

plugin: UmberPlugin                                  // the default export and `plugin`
createPlugin(options: PluginOptions): UmberPlugin
```

`UmberPlugin` is an ESLint flat-config plugin with `meta`, the [thirteen rules](rules.docs.md) in `rules`, and `configs`:

| Config        | What is on, as errors                             |
| ------------- | ------------------------------------------------- |
| `recommended` | eleven rules                                      |
| `strict`      | those, `prefer-style-value` and `no-inline-style` |

Each config registers the plugin under its name, `umber-style`. The package also has `@umber-style/eslint-plugin/oxlint.json`, the preset of oxlint with the rules of `recommended`.

`createPlugin` returns the same rules and configs under another name, with modules built into them as the [`sources` setting](../../../docs/linting.md#settings) lists them. See [A plugin for a library](../../../docs/linting.md#a-plugin-for-a-library).

| Option of `PluginOptions` | What it is                                                               |
| ------------------------- | ------------------------------------------------------------------------ |
| `name`                    | The name in a config and the prefix of the rules: `acme/no-inline-style` |
| `sources`                 | Module specifiers or globs that the rules treat as UmberStyle too        |

Both options are required.

## Examples

The recommended config, and a plugin of a library:

```ts
// eslint.config.js
const config = [plugin.configs.recommended]
// A library that re-exports UmberStyle: the same rules under its own name.
const acme = createPlugin({ name: 'acme', sources: ['@acme/**'] })
```

## Limits

- See [the limits of Linting](../../../docs/linting.md#limits).
