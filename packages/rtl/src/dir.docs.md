# dir()

A value of a property for each direction. How to set up right to left is in [Right to left](../../../docs/right-to-left.md).

## API

```text
dir<T extends string | number>(values: DirValues<T>): T
```

`values.ltr` and `values.rtl` are both optional, with no default. It returns a marked value, typed as the values it is given, so it goes wherever they go. It throws nothing.

- **`dir({ ltr, rtl })`** gives a property a value of its own for each direction, written as it is given and never flipped. A side left out writes nothing for that direction: `marginLeft: dir({ rtl: 2 })` writes `margin-left: 2px` in right to left only. It works with `rtl()` in `configure` and without it (see [Without the plugin](dir.docs.md)), so a library can use it not knowing how the app is configured (`packages/rtl/src/dir.test.ts`).

Without the plugin:

- **`dir({ ltr, rtl })`** is written for each direction under `:where(:dir(ltr))` and `:where(:dir(rtl))`, with the same `@supports not selector(:dir(ltr))` fallback that `rtl()` writes. One side only writes that side only (and its fallback, when it is the left-to-right one). When both sides are the same value, one plain declaration is written; with `rtl()` each side is written under its direction also then. With the plugin or without it, a later declaration that may override a `dir()` value is written in the rules of its directions too, after it.
- Nothing else is written for a declaration that has a side: `marginLeft: 8` stays `margin-left: 8px` in both directions. Only `rtl()` flips.
- Neither is reported in development.
- A step of an animation holds declarations only, so `dir()` and `keep()` cannot be given there, with the plugin or without it.

On React Native:

- **`dir({ ltr, rtl })`** picks its side from the nearest `Direction` for any property and is never flipped; one side only gives that side only, and the key is left out in the other direction. Under left to right (and with no `Direction`) it is its `ltr` side. It does this with `rtl()` in `configure` and without it: with no plugin, a styled component or `useStyle` whose styles hold one reads the `Direction` for it, and one whose styles hold none reads nothing (`packages/react-native/src/rtl.test.tsx`). Write each side as a native value (`2`, not `'2rem'`).

Types: `DirValues`.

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

- Without `rtl()` in `configure` the same holds on React Native: `css()` and `apply()` leave a `dir()` or `keep()` value an object, and so does a sheet entry read without `useStyle` or a styled component. A value of another mark (one made with `markValue` and no handler) is left out of the style and development reports it with `console.error`.
- On React Native with no plugin, a function style that returns a `dir()` or `keep()` value is read from the `Direction` in each render, and a sheet made from a function of the theme through `useStyle`; a value inside an object part of a style (`native`, a condition, a media query) is found too.
