# styled()

Makes a component from a tag or a component and its styles. What a style may hold is in [Writing styles](../../../docs/writing-styles.md).

## API

```text
import { styled } from '@umber-style/vue'

styled(tag, options?)(...styles)
styled.div(...styles)
styled(tag, options?)`color: red;`
```

A style is an object, a `css()` value, a function of the attributes and `theme`, or a list of them. A function in a template is called with the same. The component is a functional component: it takes any attribute, `as` and `style`, and renders its slots.

| Option of `StyledOptions`                                                      | Default                      |
| ------------------------------------------------------------------------------ | ---------------------------- |
| `name`, `slot`: the label of the class, `name-slot`                            | no name; `slot` is `'root'`  |
| `label`: the label as written                                                  | none                         |
| `inputMemo`: remember what the style functions gave                            | `hasInputMemo` of the engine |
| `shouldForwardProp(prop)`: which attributes reach the element                  | see below                    |
| `target`: a class of your own the element always has                           | none                         |
| `mapProps(props)`: the attributes the component uses, computed once per render | none                         |

Every attribute reaches the element, a string tag or a component, as it is written; `shouldForwardProp` replaces that ([Prop filters](../../../docs/prop-filters.md#vue)). `theme`, `class` and `style` are never passed on as given: `class` is joined to the class of the styles. `as` replaces a string tag; a component is given `as` as an attribute, unless `shouldForwardProp` refuses it, and then `as` replaces it. `mapProps` runs in the render function and calls nothing that reads the component's context. `FilteringStyledOptions` is for a `shouldForwardProp` that is a type guard.

`style` takes a `StyleProp`: sheet entries, handles of a sheet of the theme, style objects and lists of them. All of it is merged into the class; nothing is written as a style attribute, and a string is an error. `SheetStyleProp` is the narrower type for a prop that takes sheet entries only. Vue's `CSSProperties` is not accepted.

A component that has only object styles reads no context. One with a function style reads the theme of the nearest provider.

### Types

- `Styled<T>`: the call and the tag shorthands, `StyledTags<T>`. `CreateStyled<T>` is the same.
- `StyledFactory<T, In>`: what `styled(tag)` returns.
- `StyledComponent`: a component made by `styled`, with its `StyledStatics` (`_styles`, `_tag`, `_shouldForwardProp`, `_target`, `_mapProps`, `toString`).
- `PropsOf<C>`: the props of a component or tag.
- `Interpolation<Props, T>`: a style in any form, with the theme of this binding.

Only `style` is typed on a styled component; every other attribute is `unknown`. A function style whose parameter is annotated reads the attributes it names with their types ([Typed styles](../../../docs/typed-styles.md#the-props-of-a-styled-component)).

## Examples

A component with a prop of its own, styled again and rendered as a link:

```ts
const Button = styled('button', {
  label: 'button',
  shouldForwardProp: (prop) => prop !== 'isActive',
})({ padding: 8 }, ({ isActive, theme }) => ({
  color: isActive ? theme.palette.primary : 'inherit',
}))

const Link = styled(Button)({ textDecoration: 'underline' })
const page = () => h(Link, { as: 'a', href: '/plan', isActive: true }, () => 'Plan')
```

## Limits

- `h(Box, { tone: 'c' })` is not a type error for a prop that a function style annotates.
- The types of `style` apply to `h()` and to TSX. A template is checked only by `vue-tsc`, which this repository does not run.
- A string in a list in `style`, and a static `style="..."` in a template, work at run time but are type errors where they are checked.
- A component that forwards its `attrs` to a styled one declares `style` as a prop of its own, typed `StyleProp`, and passes it on, since `attrs.style` is `unknown`.
- A `ref<StyleProp>` is "excessively deep" to TypeScript 7.0.2: hold one with `shallowRef<StyleProp>`.
- An element given a plain object in `style` gets a function ref of the binding, which counts the class. A `ref` you put on the styled component is not affected.
