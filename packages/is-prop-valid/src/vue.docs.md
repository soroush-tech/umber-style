# isPropValid for Vue

Whether a name is a prop that the element takes, given as `shouldForwardProp`. How to set it up is in [Prop filters](../../../docs/prop-filters.md#vue).

## API

```text
import isPropValid from '@umber-style/is-prop-valid/vue'
import { isPropValid } from '@umber-style/is-prop-valid/vue' // the same function

isPropValid(prop: string): boolean
```

It takes one name, with no options and no default. It returns `true` or `false`, and throws nothing.

`@umber-style/is-prop-valid/vue` is true for:

- the attributes of HTML in their HTML form: `class`, `for`, `tabindex`, `readonly`, `maxlength`, `http-equiv`, `accept-charset`, `autoplay`, `srcset`, `popover`, `popovertarget`;
- the attributes of SVG in their XML form: kebab-case for the presentation attributes (`stroke-width`, `fill-opacity`), camelCase where SVG has it (`viewBox`, `preserveAspectRatio`, `stdDeviation`), and the namespaced ones (`xlink:href`, `xml:lang`, `xmlns:xlink`);
- the DOM properties that Vue sets by their name on an element: `tabIndex`, `readOnly`, `maxLength`, `className`, `htmlFor`, `innerHTML`, `innerText`, `textContent`, `defaultValue`;
- `data-*` and `aria-*`, in lower case;
- listeners: `on` followed by an upper-case letter, with any suffix (`onClick`, `onClickOnce`, `onScrollPassive`, `onUpdate:modelValue`);
- `class`, `style`, `key`, `ref`, `is`, and the `ref_for` and `ref_key` of Vue's types.

It is false for React's spellings that Vue writes as they are given and an element does not know (`strokeWidth`, `xmlLang`, `children`, `dangerouslySetInnerHTML`), and for `x-*`.

## Examples

Names it takes and names it does not:

```ts
import isPropValid from '@umber-style/is-prop-valid/vue'

isPropValid('tabindex') // true
isPropValid('stroke-width') // true
isPropValid('onUpdate:modelValue') // true
isPropValid('strokeWidth') // false
```

## Limits

- `/vue` is checked against Vue's types and the HTML and SVG names; no test renders every name in a browser. It does not accept the camelCase forms that the browser lower-cases (`autoPlay` on an HTML element works in Vue, and is false here), and it does not accept `x-*`.
- The lists are read from type definitions of one version: a newer attribute is `false` until the list is updated ([Limits](../../../docs/prop-filters.md#limits)).
- The entry does not know which element a prop goes to.
