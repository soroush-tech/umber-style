# Class names without a theme

After this page you can make class names from styles with `@umber-style/css`, merge them, write keyframes and global rules, render them on a server and hydrate them, and make an instance of your own or share a cache with other code.

`@umber-style/css` is the plain layer under the engine: a style goes to a cache and comes back as a class name, a string. It has no theme: no tokens, no CSS variables, no theme class and no provider. It knows no framework. It is built on the cache and the serializer of `@umber-style/core`, and on nothing else of it.

```ts
import { css, cx, keyframes, injectGlobal } from '@umber-style/css'

const card = css({ padding: 8, '&:hover': { opacity: 0.9 } }) // a class name, a string
const title = cx(card, isActive && active) // merged, the last winning
```

## When to use it, and when `styled`

Use `@umber-style/css` when code only wants a class name: an element that a script makes, a widget that takes a `className` string, a string put into a template. Nothing has to be rendered around it.

Use `styled` (see [React](react.md), [Vue](vue.md)) when a style needs the theme: token references, a theme that changes with a class on an element, a style written as a function of the theme or of props, the `style` prop, or the style elements that a framework renders on a server. None of that is in this package.

## `css`

`css` takes style objects, class names and nothing, and returns one class name for them. A style is written as in the rest of UmberStyle (see [Writing styles](writing-styles.md)). What it takes and what throws is in [its reference](../packages/css/src/css.docs.md).

### As a tag

`css` is also a tag, whose template is CSS text: see [the tagged template](../packages/css/src/css.docs.md#the-tagged-template).

## `cx`

`cx` joins class names, and merges those that this cache made into one, the last winning: see [its reference](../packages/css/src/cx.docs.md).

## `keyframes`

`keyframes` takes the steps of an animation, writes the `@keyframes` rule at once and returns its name: see [its reference](../packages/css/src/keyframes.docs.md).

## `injectGlobal`

`injectGlobal` writes global rules at once, and they stay: see [its reference](../packages/css/src/injectGlobal.docs.md).

## `getRegisteredStyles` and `merge`

Both read the class names of a string the way `cx` does: see [the default instance](../packages/css/src/instance.docs.md).

## Cascade layers: off

The engine writes every rule into a cascade layer (see [Cascade layers and overrides](cascade-layers.md)). This package does not, by default: its classes, keyframes and global rules are unlayered. A rule in a layer loses to every unlayered rule, whatever its specificity, and the CSS of an app that uses a plain class name is usually not layered. Unlayered, a class from `css()` is an ordinary class next to the app's own CSS: specificity and source order decide, as for any class. An instance can turn the layers on with `hasLayers: true` (below); a shared cache keeps its own setting.

## The server and hydration

Where there is no `document`, the rules are kept in memory and the cache extracts them, with the ids they cover:

```ts
injectGlobal({ body: { margin: 0 } })
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const card = css({ padding: 8, animation: `${fade} 1s` })
const { css: text, ids } = cache.extract()
// text is the rules of the sheet, joined; ids holds card, `@keyframes:${fade}` and the id of the global rules
```

`createStyleTag(cache)` of `@umber-style/core` makes the `<style data-style="css">` element of it (see [Plain JavaScript](plain-javascript.md)). In the browser, the cache reads the style element of its key when it is made and takes its rules as written, so a class, a `@keyframes` rule or a global rule that the server sent is not written again, with nothing to call:

```ts
const server = createInstance({ key: 'page', sheet: createMemorySheet() })
const name = server.css({ color: 'red' })
document.head.insertAdjacentHTML('beforeend', createStyleTag(server.cache))

const client = createInstance({ key: 'page' })
client.css({ color: 'red' }) // name; client.sheet.rules is []
```

When the rules reach the page another way, give their ids to `hydrate`, and they are not written:

```ts
client.hydrate(ids) // the ids of the server's cache.extract()
client.css({ color: 'red', animation: `${fade} 1s` }) // the server's class name, and no rule written
client.keyframes({ to: { opacity: 0 } }) // no rule written
client.injectGlobal({ body: { margin: 0 } }) // no rule written
```

### `flush`

`flush()` removes every rule of an instance and starts a new, empty cache: see [the default instance](../packages/css/src/instance.docs.md).

## A separate instance

`@umber-style/css/create-instance` makes an instance with its own cache, and returns the same ten functions bound to it. The options are in [its reference](../packages/css/src/createInstance.docs.md).

```ts
import createInstance from '@umber-style/css/create-instance'

const {
  css,
  cx,
  keyframes,
  injectGlobal,
  cache,
  sheet,
  flush,
  hydrate,
  getRegisteredStyles,
  merge,
} = createInstance({ key: 'app' })
```

### A shared cache

Give `cache` to make the classes of the instance in a cache that other code uses, an engine's for one, so that both live in one cache and one sheet, and one extraction holds both: the rules are in [createInstance](../packages/css/src/createInstance.docs.md#a-shared-cache).

A cache of `@umber-style/cache` is taken as it is, with no `sheet` and no cast: it carries its style elements as its `sheet` member, and the instance's `sheet` is that member (typed `UmberSheet`). A styled component under `<CacheProvider value={cache}>` and a class of the instance then live in one cache, and one server instance extracts both, each in the cache's layers (`packages/server/src/sharedCache.test.tsx`):

```tsx
import createCache from '@umber-style/cache'
import createCssInstance from '@umber-style/css/create-instance'
import createInstance from '@umber-style/server/create-instance'

const cache = createCache({ key: 'shop' })
const instance = createCssInstance({ cache })
const badge = instance.css({ margin: 4 })
// render the page under <CacheProvider value={cache}>, then:
const { css } = createInstance(cache).extractCritical(html)
// css holds `@layer shop-components{.${badge}{margin:4px;}}` and the rules of the page's components
```

## Everything `@umber-style/css` exports

<!-- readme:css-api start -->

| Export                                                                   | What it is                                                                          |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `css`, `cx`, `keyframes`, `injectGlobal`                                 | Class names, merged class names, animation names, global rules                      |
| `cache`, `sheet`                                                         | The cache of the default instance (key `css`, no layers) and the sheet it writes to |
| `flush`, `hydrate`                                                       | Empty the cache; mark rules as present                                              |
| `getRegisteredStyles`, `merge`                                           | Read and merge the classes of a class string                                        |
| `@umber-style/css/create-instance` (default export and `createInstance`) | `createInstance(options)`, a separate instance                                      |

<!-- readme:css-api end -->

The types, and the types of the core that are exported again so that a file needs one import, are on [the types page](../packages/css/src/types.docs.md). `css` here returns a class name, a string, not the `SerializedStyles` that `css()` of a binding returns.

## Limits

What is particular to one function is in the Limits of its reference: [css](../packages/css/src/css.docs.md#limits) and [the default instance](../packages/css/src/instance.docs.md#limits).

<!-- readme:css-limits start -->

- There is no theme. A token reference, a `when()` key or a function of the theme does nothing here: use `styled` and the engine for them.
- The default instance and an engine both default to the prefix `css`, and so to the same `<style data-style="css">` element. In a browser, a cache compares the options stamp that a server wrote on that element with its own: on a page that a server rendered with an engine of the prefix `css`, the first use of `@umber-style/css` (`css()`, `injectGlobal`, `keyframes`, `hydrate`) throws, because the options differ (the engine writes layers, this package does not). Importing it alone does not. The same style also gives the same class name in both, with different rules. So the two must not share a prefix unless they share one cache: either give the engine its own prefix (`createEngine(theme, { prefix: 'app' })`), or make one cache and give it to both, as in [A shared cache](#a-shared-cache) (`createEngine(theme, { cache })` and `createInstance({ cache, sheet })`).

<!-- readme:css-limits end -->

- What a bundler keeps of the core was checked with one bundler, for an entry that imports `css`: the engine, the tokens and the page extraction are left out; the cache, its development checks, the serializer, the keyframes and the template parser are kept (about 35 KB minified, 13 KB gzipped). Other bundlers were not tried.
- The package was run in Node and in jsdom. It was not run in a real browser by its tests.
