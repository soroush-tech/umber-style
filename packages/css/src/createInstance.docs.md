# createInstance()

An instance with a cache of its own, or over a cache that other code uses.

## API

```text
import createInstance from '@umber-style/css/create-instance'
import { createInstance } from '@umber-style/css/create-instance' // the same function

createInstance(options?: InstanceOptions): CssInstance
```

It returns the ten functions of the default instance, bound to the new one: [`css`](css.docs.md), [`cx`](cx.docs.md), [`keyframes`](keyframes.docs.md), [`injectGlobal`](injectGlobal.docs.md) and [`cache`, `sheet`, `flush`, `hydrate`, `getRegisteredStyles`, `merge`](instance.docs.md). A library that ships a CommonJS build imports it by name: see [React](../../../docs/react.md#a-library-that-ships-a-commonjs-build).

The options are those of the core's `createCache` (see [Options reference](../../../docs/options.md)), with `key` for `prefix`:

| Option      | What it does                                                                                                                                                                                                    |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`       | The first part of every class name, and the key of the style element, `data-style="<key>"`. Default `css`                                                                                                       |
| `hasLayers` | Whether rules go into cascade layers. Default `false` here                                                                                                                                                      |
| `sheet`     | Where rules go. Default: the style element of the key when there is a `document`, otherwise an in-memory sheet                                                                                                  |
| `speedy`    | Whether the rules go into one element with `insertRule` (`true`), or each rule is the text of a style element of its own, which `textContent` shows (`false`). Default: `true` in production, `false` otherwise |
| `cache`     | A cache to share, below                                                                                                                                                                                         |
| the others  | As `createCache` takes them: `suffix`, `hasLabels`, `hasColorFallbacks`, `hasValueRepair`, `hasDevChecks` and the rest                                                                                          |

### A shared cache

`cache` makes the classes of the instance in a cache that other code uses. Give the sheet that the cache writes to as `sheet`, unless the cache carries it as a `sheet` member, as a cache of `@umber-style/cache` does (typed `UmberSheet`).

The options of a shared cache are its own: the other options are not read, and a `key` that differs from its prefix throws a `TypeError`. A class of the instance is in the cache's layers when the cache has them.

It throws a `TypeError` for a `key` that differs from the prefix of the given cache, and for a given cache with no `sheet` member and no `sheet`. It throws an `Error` for a `key` that is not lowercase letters, digits and hyphens starting with a letter.

Types: `InstanceOptions`, `CssInstance`, `SharedCache`. The core's types that this entry names are on [the types page](types.docs.md).

## Examples

With cascade layers:

```ts
const layered = createInstance({ key: 'l', sheet: createMemorySheet(), hasLayers: true })
const name = layered.css({ color: 'red' })
// layered.sheet.rules is ['@layer l-theme,l-global,l-components,l-overrides;', `@layer l-components{.${name}{color:red;}}`]
```

An engine and an instance over one cache:

```ts
const sheet = createMemorySheet()
const shared = createCache({ prefix: 'shared', sheet })
const engine = createEngine({ space: [0, 4] }, { cache: shared })
const instance = createInstance({ cache: shared, sheet })
const fromEngine = engine.css({ padding: engine.refs.space[1] })
const name = instance.css(fromEngine, { margin: 0 })
// shared.extract().css holds `.${name}{padding:var(--shared-space-1);margin:0;}`
```
