# selectors.ts

## What it does

The selector stage of the serializer. `splitSelectors(selector)` splits a selector on the commas that are not
inside brackets or parentheses. `toSelectorText(selector)` is the selector as the engine writes a list: each
part trimmed, joined by `,` with no space. `resolveSelector(parent, key)` is the selector a nested key makes
inside its parent, with `&` standing for the parent. `prefixSelector` and `suffixSelector` put text in front
of, or at the end of, each part of a list. `conditionSelector(selector, condition)` adds the condition of a
plugin (`:dir(rtl)`) to the element each part selects: at its end, or in front of its pseudo-element
(`.a::before` is `.a:dir(rtl)::before`), which no pseudo-class may follow.

## Why it exists

A nested key is a selector relative to its parent, and both may be lists (`'&:hover, &:focus'` inside
`'.a, .b'`): the result is the product of the two lists. The serializer needs the rule in one place, with the
same text for the same selectors.

## The logic

```mermaid
flowchart TD
  resolve["resolveSelector(parent, key)"] --> comma{"a comma in the parent or the key?"}
  comma -->|no| one["joinSelector(parent, key): one part each, no split"]
  comma -->|yes| product["split both; each part of the key in each parent, joined by ','"]
  one --> join
  product --> join{"joinSelector(one, part)"}
  join -->|"& in the part"| amp["& replaced by the parent"]
  join -->|"starts with ':'"| colon["the parent itself: parent + part"]
  join -->|else| desc["a descendant: parent + ' ' + part"]
```

## What it guarantees

- A key with no comma and a parent with none are joined as one part each, without making lists: the same text
  as the split would give.
- `html, body` is `html,body`: the text of a list does not depend on how it was written.

## Decisions

- The fast path for no comma (issue 10): a nested key and its parent with no comma are joined without
  splitting them into lists.

## Limits

- Selector splitting counts only `()` and `[]`; a comma inside a string in a selector is not protected.
- `conditionSelector` finds a pseudo-element by its `::`; the old one-colon forms (`:before`) get the
  condition after them, which a browser drops.
