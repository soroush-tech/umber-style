# em.ts

## What it does

A length in `em` is text (`'-0.05em'`, from `em()` or written by hand) until a font size is known. This file
finds those lengths in native styles, marks the styles that hold one, and turns them into points for one
element (`resolveEms`) or takes them out of a sheet entry (`mapEms`). It warns about nothing: the caller
gives it what to do with a value.

## Why it exists

The size an `em` is relative to can come from any style of an element (a function style, the `style` prop, the
text scope above), so `../styled/toNativeStyle.ts`, which sees one style, cannot read it (#283). It only
marks the style (`markEms`); `../styled/styled.ts` resolves over the whole list at the end of a render (`../styled/elementEms.ts`).

## The logic

```mermaid
flowchart TD
  given["a style"] --> mark["markEms: an em under a length key, an offset or transform?"]
  mark -->|"no"| plain["left as it is, nothing made"]
  mark -->|"yes"| set["in the WeakSet of marked styles"]
  set --> where{"where is it used?"}
  where -->|"sheet entry, css()"| strip["mapEms: left out, the caller warns"]
  where -->|"the styles of one element"| own["the last fontSize of the list: a number, or an em times the size above"]
  own --> size{"one found?"}
  size -->|"yes"| use["other ems times it"]
  size -->|"no"| above{"a number inherited?"}
  above -->|"yes"| inherit["other ems times it"]
  above -->|"no"| base["times remBase, and onBase is told"]
  use --> copy["a copy of each marked style with points"]
  inherit --> copy
  base --> copy
```

## The data

The styles that take an em are the keys of `LENGTH_KEY_SET` (`units.ts`), whose value is the text, then
`shadowOffset` and `textShadowOffset`, whose `width` and `height` are, and `transform`, a list whose items'
members are. The marked styles are held in a module `WeakSet`, so an entry leaves with its style.

## What it guarantees

- A style with no em is not copied, and marking it makes nothing; `resolveEms` is called only for a list that
  holds a marked style, so a component without an em allocates what it did before.
- An object is read only under an offset key or in the list of `transform`: a shared value of the animation
  library under another key is never read (reading it is its number).
- An em `fontSize` is relative to the size above, every other em to the element's final `fontSize`, in any
  order of keys and styles.
- A negative em is worked out on its absolute value and the sign put back, rounded as `tidy` rounds (`calc.ts`).
- A value left out of an offset takes the whole offset with it, and one of `transform` its item.

## Limits

- `boxShadow`, a `transform` written as text and `calc()` are not read.
- A mark stays on a style object that is changed after; resolving it then copies it for nothing.
