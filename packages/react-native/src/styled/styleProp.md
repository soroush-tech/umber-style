# styleProp.ts

## What it does

Reads the `style` prop of one render of a styled component and resolves what in it depends on the render:
state keys, `&[data-on]` keys, media query keys and condition keys, in an object, in a list at any depth, or
in a sheet entry (`entryParts.md`), and translates its motion. `useStyleProp(style, settings, readCondition)`
gives the keys the prop names (`keys`), whether it holds motion (`isMoving`) and `resolve(interaction)`, the
style for what the component is doing.

## Why it exists

The styles of a component are known when it is made, so `styled.ts` picks its component from them. The
`style` prop is known only in a render and changes between renders. What it holds must change neither the
hooks of a component, and must change the element it renders only where it has to (motion needs the animated
component), or React would mount the element again. So this is one path that every component takes: one hook,
the media key, called whatever the style holds, and a provider read with `use`, which may be left out of a
render.

## The logic

```mermaid
flowchart TD
  prop["style prop (handles already replaced by their entries)"] --> keys["readStyleKeys: lists walked; an entry gives the keys of its source, an object its own"]
  keys --> cond{"a condition key?"}
  cond -->|"yes"| read["readCondition: the nearest provider"]
  cond -->|"no"| none["no context read"]
  read --> moving["with motion: an animation or transition key in an object, an entry or a part of one?"]
  none --> moving
  moving --> hook["useMediaKey over the queries, the scheme and the motion of the style: subscribes to nothing with none"]
  hook --> any{"any key to resolve, or motion?"}
  any -->|"no"| same["the style as it is"]
  any -->|"yes"| item{"each item, the list flattened"}
  item -->|"a sheet entry with parts"| entry["a layer for each block of its source that applies, made once; registered with the platform unless a state leads to it"]
  item -->|"an object with a key"| object["a layer for each block that applies, each through toNativeStyle"]
  item -->|"an object with motion and no key"| translated["one layer: toNativeStyle of it, or the object itself where that changes nothing"]
  item -->|"anything else"| kept["one layer: the same value"]
  translated --> order
  entry --> order["orderAsWeb (webOrder.md)"]
  object --> order
  kept --> order
```

## What it guarantees

- An item with no key to resolve and no motion is the same value as given: a registered style stays
  registered, a plain object is not converted, a shared value is not read.
- An item with motion that is translated already (a sheet entry, the library's own longhands) is the same
  value as given too.
- The order is the web's for the whole prop: a list is one style, ordered as `webOrder.md` says.
- An object with a key, or with motion where `motion` runs it, is turned into a native style whole, block by
  block, so its plain keys are converted too, web-only keys are dropped and, with `motion`, its animation and
  transition keys are translated. Any other object is left as written.
- A key is what `toNativeStyle.ts` reads, at any depth of the condition, state, media and `native` parts.
- A function is not read: what a function `style` of a `Pressable` returns is put in the list as it is.

## Decisions

- Motion in the `style` prop keeps the instance in the animated form (`styled.md`, `isKeptAnimated`), from the
  first render that has it. It counts in a part that does not apply too, as in the styles of a component, so
  that a press or a change of width mounts nothing. Rejected: noting it on the component, which would animate
  instances that are never given motion.
- Without `motion` nothing is looked for: the walk is one `undefined` test.
- An object given in the prop is resolved in every render, not cached: it is usually a new object.
