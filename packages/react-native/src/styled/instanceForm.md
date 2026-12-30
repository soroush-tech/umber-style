# instanceForm.ts

## What it does

Decides the form of one instance of a styled component: `noteInstanceForm` sets `memory.isAnimated` for a
render, and
`keepsOwnPress` says whether a `Pressable` gets a function `style` for its own press alone, for good once its
`style` prop named `pressed`. `listOwnHeld` adds `pressed` to the states kept from events where an instance kept animated needs it.

## Why it exists

Whether a function style returns motion is known only after it ran, and a change from the plain component to
the animated one mounts the element again. One flag for all instances of a component mounted again each one
that was there when another started to animate, so the form is each instance's own.

## The logic

```mermaid
flowchart TD
  render["a render of an instance"] --> run{"its function styles animate?"}
  run -->|"yes"| mounted{"mounted without the animated form?"}
  mounted -->|"yes"| warned["development warning"]
  mounted --> on["memory.isAnimated, for good"]
  warned --> on
  run -->|"no"| first{"the first render of the instance?"}
  first -->|"yes"| flag["what its component is now"]
  first -->|"no"| same["as it was"]
  render --> kept{"a Pressable kept animated by a prop, no layout in this render, pressed named or a function style?"}
  kept -->|"yes"| press["pressed is kept from onPressIn and onPressOut"]
```

## What it guarantees

- `memory.isAnimated` never turns false again.
- An instance that never returns motion keeps the form it mounted with.

## Decisions

- The state is in the memory of the held states (`../state/interaction.md`), so a component has no more
  hooks than before.
