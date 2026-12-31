# dir()

A value of a property for each direction. How to set up right to left is in [Right to left](../../../docs/right-to-left.md).

## API

```text
dir<T extends string | number>(values: DirValues<T>): T
dir(values: { ltr?: L; rtl?: R }): L | R   // a side is a live value
```

`values.ltr` and `values.rtl` are both optional, with no default. It returns a marked value, typed as the values it is given, so it goes wherever they go. It throws nothing.

It gives a property a value of its own for each direction, written as it is given and never flipped. A side left out writes nothing for that direction: `marginLeft: dir({ rtl: 2 })` writes `margin-left: 2px` in right to left only. It works with `rtl()` in `configure` and without it, so a library can use it not knowing how the app is configured.

A side may be a live value of `useStyleValue` (or, on React Native, of `useDerivedValue`), on one side or both. The result then goes where both sides go.

On the web:

- A live value is its reference (`var(...)`) under its direction, and its setter writes no rule.

- Each side is written under `:where(:dir(ltr))` or `:where(:dir(rtl))`, with the same `@supports not selector(:dir(ltr))` fallback that `rtl()` writes; a fallback only for the left-to-right side. A later declaration that may override a `dir()` value is written in the rules of its directions too, after it.
- Without `rtl()`, two sides that are the same value are one plain declaration; with it each side is written under its direction also then.
- Nothing else is written for a declaration that has a side: `marginLeft: 8` stays `margin-left: 8px` in both directions. Only `rtl()` flips.
- Neither is reported in development.
- A step of an animation holds declarations only, so `dir()` and `keep()` cannot be given there, with the plugin or without it.

On React Native:

- `dir()` picks its side from the nearest `Direction` for any property and is never flipped; one side only gives that side only, and the key is left out in the other direction. Under left to right (and with no `Direction`) it is its `ltr` side. It does this with `rtl()` in `configure` and without it: with no plugin, a styled component or `useStyle` whose styles hold one reads the `Direction` for it, and one whose styles hold none reads nothing. Write each side as a native value (`2`, not `'2rem'`).
- In the `style` prop of a styled component it picks its side too, and no plugin flips the prop. With the animated entry, a shared value on a side is followed on the UI thread, and a component given one on either side renders the animated form in both directions, so a change of direction mounts nothing. Without the entry the side is the number of the plain value.

Types: `DirValues`, and `SharedStyleValue` of the core, exported again.

## Examples

A value for each direction, in a component:

```ts
const Item = styled('li', { name: 'Item' })({
  marginLeft: 8,
  textAlign: 'left',
  color: 'teal',
  marginTop: dir({ ltr: 2, rtl: 4 }),
})
```

## Limits

- On React Native a live value is followed only from the `style` prop, as without `dir()`. In the styles of a component and in a sheet entry the side is picked, but the element is not the animated one for it. An entry of `useStyle` given to `style` holds only the side picked, so a change of direction to a side with a plain value mounts the element again.
- On React Native `dir()` is read at a top-level key, not inside an item of a `transform` list, nor in what a function `style` returns.
- Without `rtl()` in `configure` the same holds on React Native: `css()` and `apply()` leave a `dir()` or `keep()` value an object, and so does a sheet entry read without `useStyle` or a styled component. A value of another mark (one made with `markValue` and no handler) is left out of the style and development reports it with `console.error`.
- On React Native with no plugin, a function style that returns a `dir()` or `keep()` value is read from the `Direction` in each render, and a sheet made from a function of the theme through `useStyle`; a value inside an object part of a style (`native`, a condition, a media query) is found too.
