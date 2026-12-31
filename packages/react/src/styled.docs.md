# styled()

Makes a component from a tag or a component and its styles. What a style may hold is in [Writing styles](../../../docs/writing-styles.md).

## API

```text
import { styled } from '@umber-style/react'

styled(tag, options?)(...styles)
styled.div(...styles)
styled(tag, options?)`color: red;`
```

A style is an object, a `css()` value, a function of the props and `theme`, or a list of them. The component takes the props of the tag, its own, `as` and `style`.

| Option of `StyledOptions`                                                 | Default                      |
| ------------------------------------------------------------------------- | ---------------------------- |
| `name`, `slot`: the label of the class, `name-slot`                       | no name; `slot` is `'root'`  |
| `label`: the label as written                                             | none                         |
| `inputMemo`: remember what the style functions gave                       | `hasInputMemo` of the engine |
| `shouldForwardProp(prop)`: which props reach the element                  | see below                    |
| `target`: a class of your own the element always has                      | none                         |
| `mapProps(props)`: the props the component uses, computed once per render | none                         |

A string tag gets the attributes of HTML and SVG by their React names, `data-*`, `aria-*`, event handlers and React's own props; a custom element and a component get every prop. `shouldForwardProp` replaces that. `theme`, `className` and `style` are never passed on. `as` replaces a string tag; a component that is not made by `styled` is given `as` as a prop, unless `shouldForwardProp` refuses it, and then `as` replaces it. `FilteringStyledOptions` is for a `shouldForwardProp` that is a type guard: the component takes only the props it names.

`style` takes a `StyleProp`: sheet entries, style objects, `CSSProperties` (not with strict style types) and lists of them. All of it is merged into the class; nothing is written as a style attribute, and a string is an error. `SheetStyleProp` is the narrower type for a prop that takes sheet entries only.

A component that has only object styles reads no context. One with a function style reads the theme of the nearest provider.

### Types

- `Styled<T>`: `StyledCall<T>` (the call) and `StyledTags<T>` (the tag shorthands). `CreateStyled<T>` is the same.
- `StyledFactory<T, C>` and `CreateStyledComponent`: what `styled(tag)` returns.
- `StyledComponent<C, P>`: a component made by `styled`, with its `StyledStatics` (`_styles`, `_tag`, `_shouldForwardProp`, `_target`, `_mapProps`, `toString`).
- `PropsOf<C>`: the props of a component or tag.
- `Interpolation<Props, T>`: a style in any form, with the theme of this binding.

## Examples

A component with a prop of its own, styled again and rendered as a link:

```tsx
const Button = styled('button', {
  label: 'button',
  shouldForwardProp: (prop) => prop !== 'isActive',
})<{ isActive?: boolean }>({ padding: 8 }, ({ isActive, theme }) => ({
  color: isActive ? theme.palette.primary : 'inherit',
}))

const Link = styled(Button)({ textDecoration: 'underline' })
const page = (
  <Link as="a" href="/plan" isActive>
    Plan
  </Link>
)
```

## Limits

- An element given a plain object in `style` renders a second, empty child in the browser, so the root of the component is a list.
