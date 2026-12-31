# isPropValid for React

Whether a name is a prop that the element takes, given as `shouldForwardProp`. How to set it up is in [Prop filters](../../../docs/prop-filters.md#react).

## API

```text
import isPropValid from '@umber-style/is-prop-valid/react'
import { isPropValid } from '@umber-style/is-prop-valid/react' // the same function

isPropValid(prop: string): boolean
```

It takes one name, with no options and no default. It returns `true` or `false`, and throws nothing.

`@umber-style/is-prop-valid/react` is true for:

- the attributes of HTML and SVG, by their React names: `id`, `tabIndex`, `htmlFor`, `className`, `readOnly`, `autoPlay`, `srcSet`, `fetchPriority`, `popoverTarget`, `inert`, `strokeWidth`, `fillOpacity`, `viewBox`, `xlinkHref`, `xmlLang` and the rest;
- `data-*` and `aria-*`, in any case (`DATA-row` too: an HTML attribute name is not case-sensitive), and `x-*`;
- event handlers: `on` followed by any character whose code is below 91 (`[`). That is an upper-case letter (`onClick`, `onPointerDownCapture`), and also a digit, a space, `-`, `:`, `@` and the other ASCII signs below `[` (`on-click`, `on1`, `on:x`), which the predicate apps use today accepts too. React itself writes no prop of that second shape to a host element;
- React's own props: `children`, `ref`, `key`, `style`, `dangerouslySetInnerHTML`, `defaultValue`, `defaultChecked`, `suppressHydrationWarning`, `suppressContentEditableWarning`, `precedence`;
- older and other spellings that apps forward: `class`, `for`, `autofocus`, `fetchpriority`, `innerHTML`, `allowTransparency`, `valueLink`.

## Examples

Names it takes and names it does not:

```ts
import isPropValid from '@umber-style/is-prop-valid/react'

isPropValid('tabIndex') // true
isPropValid('data-row') // true
isPropValid('onClick') // true
isPropValid('variant') // false
```

## Limits

- The lists are read from type definitions of one version: a newer attribute is `false` until the list is updated ([Limits](../../../docs/prop-filters.md#limits)).
- The entry does not know which element a prop goes to.
