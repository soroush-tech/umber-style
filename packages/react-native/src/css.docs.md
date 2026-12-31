# css()

One native style made once and passed around.

## API

```text
import { css } from '@umber-style/react-native'

css(...styles: NativeCssArgument[]): NativeStyleObject
css`padding-top: 8px;`
```

Each style is turned into a native style as a sheet entry is (lengths in `px` and `rem` are numbers, web-only keys are dropped) and merged in order, the last key winning. Lists are flattened and falsy values dropped. As a tag, the template is read as CSS text: `padding-top: 8px` is `{ paddingTop: 8 }`; a shorthand with several values stays a string, with a warning. It returns a plain object, for `style`. It throws a `TypeError` for a function, for a handle of a sheet and for anything else that is not a style. `NativeCssFunction` is its type.

## Examples

A style given to a styled component:

```tsx
const rounded = css({ borderRadius: 8 }, { padding: 16 })
const Panel = styled(View)({ margin: 0 })

const page = <Panel style={rounded} />
```

## Limits

- `styled` does not take a template here.
- A state or condition key in `css()` never applies.
