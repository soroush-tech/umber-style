# Shared styles and their types

What a style of shared code may hold, and the types that name it. See [Typed styles](../../../docs/typed-styles.md#web-and-mobile-umber-stylereact-hybrid) and [Style sheets and the style prop](../../../docs/style-sheets.md#one-component-source-for-web-and-mobile).

## API

A shared style holds the keys both platforms have, state and color scheme blocks, and two parts for one platform: `web`, which takes a web style, and `native`, which takes a `NativeStyleObject`. Its `theme` is the theme as React Native holds it, on both platforms.

The types:

| Type                                                 | What it is                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `SharedStyled<T, K>`                                 | `styled`: a tag or component and options, then the styles                          |
| `SharedStyledComponent<C, P>`                        | What it makes: the props of the tag, its own, the state props, `as` and `style`    |
| `SharedPublicComponent<C, P>`                        | The same without the state props, for what a library exports                       |
| `SharedStyleProp`                                    | What `style` takes: entries, handles, shared style objects and lists of them       |
| `SheetStyleProp`                                     | Entries and handles only                                                           |
| `SharedEntry`                                        | An entry of a sheet: a class name on the web, a registered style on React Native   |
| `SharedStyleSheet<T, K>`, `SharedSheetDefinition<S>` | `StyleSheet`, and what `create` returns for a function of the theme                |
| `SharedApply`, `SharedApplied`                       | `apply`, and the props it returns: `className` on the web, `style` on React Native |
| `SharedCss`, `SharedCssArgument`                     | `css` and what it takes                                                            |
| `SharedUseStyleValue`, `SharedStyleValueSetter<V>`   | `useStyleValue`, and its setter                                                    |

The other shared style types, such as `SharedStyleObject` and `SharedTheme`, are [those of the core](../../core/src/SharedStyleObject.docs.md).

## Examples

A state, and a part for each platform:

```tsx
const Card = styled(View)({
  borderRadius: 8,
  ...at(state('pressed'), { opacity: 0.6 }),
  web: { cursor: 'pointer' },
  native: { elevation: 2 },
})
```
