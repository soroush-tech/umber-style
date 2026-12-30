# styleProp.ts

## What it does

Reads the `style` prop of one render of a styled component and resolves what in it depends on the render:
state keys, `&[data-on]` keys, media query keys and condition keys, in an object, in a list at any depth, or
in a sheet entry (`entryParts.md`). `useStyleProp(style, settings, readCondition)` gives the keys the prop
names (`keys`) and `resolve(interaction)`, the style for what the component is doing.

## Why it exists

The styles of a component are known when it is made, so `styled.ts` picks its component from them. The
`style` prop is known only in a render and changes between renders. What it holds must change neither the
hooks of a component nor the element it renders, or React would mount the element again. So this is one
path that every component takes: one hook, the media key, called whatever the style holds, and a provider
read with `use`, which may be left out of a render.

## The logic

```mermaid
flowchart TD
  prop["style prop (handles already replaced by their entries)"] --> keys["readStyleKeys: lists walked; an entry gives the keys of its source, an object its own"]
  keys --> cond{"a condition key?"}
  cond -->|"yes"| read["readCondition: the nearest provider"]
  cond -->|"no"| none["no context read"]
  read --> hook["useMediaKey over the queries and the scheme of the style: subscribes to nothing with neither"]
  none --> hook
  hook --> any{"any key?"}
  any -->|"no"| same["the style as it is"]
  any -->|"yes"| item{"each item"}
  item -->|"a sheet entry with parts"| entry["resolved from its source, made once for each theme, scheme, window and states; registered with the platform while no state holds"]
  item -->|"an object with a key"| object["toNativeStyle, as a style of the component is"]
  item -->|"anything else"| kept["the same value"]
```

## What it guarantees

- An item with no key to resolve is the same value as given: a registered style stays registered, a plain
  object is not converted, a shared value is not read.
- An object with a key is turned into a native style whole, so its plain keys are converted too, web-only
  keys are dropped and, with `motion`, its animation and transition keys are translated. An object with no
  key is left as written.
- A key is what `toNativeStyle.ts` reads, at any depth of the condition, state, media and `native` parts.
- A function is not read: what a function `style` of a `Pressable` returns is put in the list as it is.

## Decisions

- Nothing about the `style` prop makes a component animated: a transition key in it is translated where
  its object has a key to resolve, and runs only on a component that animates by its own styles.
- An object given in the prop is resolved in every render, not cached: it is usually a new object.
