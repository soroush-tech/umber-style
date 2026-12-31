# The styled default export

The [`styled` of the React binding](../../react/src/styled.docs.md) as a default export, for code that imports it that way.

## API

```text
import styled from '@umber-style/styled'
import { styled } from '@umber-style/styled'
```

Both are the same function as `styled` of `@umber-style/react`: `configure` there sets its engine, and under the `react-server` condition it is the server build. The entry also exports the types of `styled` of that binding: `CreateStyled`, `CreateStyledComponent`, `CSSObject`, `FilteringStyledOptions`, `Interpolation`, `PropsOf`, `Register`, `Styled`, `StyledComponent`, `StyledFactory`, `StyledOptions`, `StyledStatics`, `StyledTags`, `StyleProp`, `StyleTypeOptions` and `Theme`.

## Examples

A component made with the default export:

```tsx
const Card = styled('div')({ padding: 16 })
```
