# cx()

Joins class names, and merges those of this cache into one.

## API

```text
cx(...classNames: ClassNamesInput[]): string
```

`cx` takes class names, falsy values, lists and objects whose keys are class names that are kept when their value is truthy. When two or more of the classes were made by this cache, they are merged into one new class, the last winning, and the other class names pass through in front of it. It has no options, returns `''` for nothing and throws nothing.

With fewer than two classes of this cache the string is kept as it is: `cx('app', card)` is `` `app ${card}` ``.

Types: `ClassNamesInput`.

## Examples

Merging, passing other names through, lists and objects:

```ts
const card = css({ padding: 8, color: 'black' })
const active = css({ color: 'red' })
cx(card, active) // the class of { padding: 8, color: 'red' }
cx('app', card, 'open', active) // `app open ${the class of { padding: 8, color: 'red' }}`
cx([card, [null, { [active]: true, hidden: false }]], undefined, false, '') // as cx(card, active)
cx({ app: 1, other: 0 }, ['open']) // 'app open'
```
