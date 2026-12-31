# The default instance: cache, sheet, flush(), hydrate(), getRegisteredStyles() and merge()

The other six members of the default instance, whose key is `css` and which has no cascade layers. Every copy of the package in a program shares it. [createInstance](createInstance.docs.md) gives the same members of an instance of your own.

## API

| Name                                                                               | What it is                                                    |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `cache`                                                                            | The cache of the instance. After `flush` it reads the new one |
| `sheet`                                                                            | The sheet the cache writes to                                 |
| `flush()`                                                                          | Empties the sheet and starts a new cache                      |
| `hydrate(ids: readonly string[]): void`                                            | Marks rules as present, so that they are not written          |
| `getRegisteredStyles(registeredStyles: StyleObject[], classNames: string): string` | Reads the styles of the classes of a string                   |
| `merge(className: string): string`                                                 | Merges the classes of a string                                |

None has an option.

These two read the class names of a string the way `cx` does:

- `getRegisteredStyles(registeredStyles, classNames)` pushes the style object of each class of `classNames` that this cache made onto the array `registeredStyles`, in order, and returns the other class names, each followed by a space. The styles are objects, which `css` takes back.
- `merge(className)` merges the classes of `className` that this cache made into one new class, the last winning, after the other class names, when there are two or more of them; with fewer it returns `className` as it is. `cx` is `merge` of the joined class names.

`flush()` removes every rule from the sheet of the instance and starts a new, empty cache over it: the classes, the global rules and the hydrated ids are forgotten, and a style is written again when it is next used. `cache` reads the new cache after it. In a browser the rules are removed from the style element, which stays, empty, for the next rule; the element is made at the first rule an instance writes, so an instance that writes nothing adds none.

`flush` throws a `TypeError` for an instance that was given its cache (below): other code shares it, and only its owner can empty it. `flush` returns nothing.

`hydrate` marks the ids that the server's `cache.extract()` gave. See [The server and hydration](../../../docs/css.md#the-server-and-hydration).

## Examples

Reading and merging the classes of a string:

```ts
const first = css({ color: 'red' })
const second = css({ margin: 0 })
const styles: StyleObject[] = []
getRegisteredStyles(styles, ` app  ${first} open ${second}`) // 'app open '
// styles is [{ color: 'red' }, { margin: 0 }]

merge(`${first} app ${second}`) // `app ${the class of { color: 'red', margin: 0 }}`
merge(`app ${first}`) // `app ${first}`
```

Emptying the cache:

```ts
const name = css({ margin: 2 })
flush()
// sheet.rules is [], cache.registered.size is 0
const again = css({ margin: 2 }) // name again, and sheet.rules is ['.css-...{margin:2px;}']
```

## Limits

- `hydrate` marks ids; it does not check that their rules are on the page.
- `flush` cannot remove rules from a sheet that has no `remove` (they stay, and the new cache writes them again when they are used), nor the rules that a server sent in a style element. Each `flush` in a browser makes a new cache, which watches the head of the document for style elements as the first one did; the watch of the old one is not stopped.
- The class of `cx` and `merge` is a new class; the classes merged into it stay in the sheet.
- `getRegisteredStyles` collects style objects, not CSS text.
