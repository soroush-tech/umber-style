# interaction.ts

## What it does

What a styled component knows of its own state, for the `state()` keys: `readInteraction(props, held?)`
reads `disabled`, `pressed`, `hovered` and `focused` from the props and the states the component keeps;
`readInteraction` also takes the names of the data attributes the styles test (`&[data-on]`) and gives `attributes`, the ones whose prop is set (anything but `false`, `null` and `undefined`); a data attribute is not kept from events. `useHeldStates()` keeps hover and focus (and the press of a component that animates) as React state;
`createHeldHandlers(names, props, held)` makes the `onHoverIn`/`onHoverOut`, `onFocus`/`onBlur` and
`onPressIn`/`onPressOut` handlers that set them and then call the author's own;
`isStateProp` and `isHeldName` answer which names are the state props and which states are kept.

## Why it exists

React Native has no cascade to decide `:active` or `:hover`. A component tells its state through its props
(`disabled`, `aria-disabled`, `accessibilityState`, `editable`), through `Pressable`'s style callback
(`pressed`, handled in `../styled/styled.ts`), or through events (`onHoverIn`, `onFocus`). This file is the part of
`../styled/styled.ts` that reads props and keeps event state, so that the component shapes stay readable. Only
`../styled/styled.ts` imports it.

## The logic

```mermaid
flowchart TD
  props["props of a render"] --> dis{"disabled, aria-disabled, accessibilityState.disabled true, or editable false?"}
  dis -->|"yes"| d1["disabled: true"]
  dis -->|"no"| d0["disabled: false"]
  props --> told["pressed, hovered, focused props are true?"]
  heldNode["held states: hovered, focused"] --> or1["hovered = prop or held"]
  told --> or1
  told --> or2["focused = prop or held"]
  heldNode --> or2
  told --> p1["pressed = prop or held (held only for a component that animates)"]
  heldNode --> p1
  names["held names of the object styles"] --> handlers["createHeldHandlers"]
  handlers --> on["onHoverIn / onFocus: set true, then the author's handler"]
  handlers --> off["onHoverOut / onBlur: set false, then the author's handler"]
  on --> setNode["useHeldStates.set: no new object when already so"]
  off --> setNode
```

## The data

`InteractionState` (from `conditions.ts`) is `{ hovered?, pressed?, focused?, disabled? }`. `HeldStates` is
`{ states, set, memory }`: the hover and focus kept now, the setter the handlers call, and what the
component remembers of earlier renders (`isPressFollowed`, and `isAnimated` and `isKeptAnimated`, the form of the instance,
`../styled/styled.md`), written in a render and never rendered for. `listHeardStates(own, inStyle, isMoving, held)` gives the states a render listens for. `HELD_EVENTS` maps
`hovered` to `['onHoverIn', 'onHoverOut']`, `focused` to `['onFocus', 'onBlur']` and `pressed` to
`['onPressIn', 'onPressOut']`, the names `Pressable`, `TextInput` and the touchables take. `HeldName` is
the three; `isHeldName` answers for hover and focus only, the states that every component naming them
keeps.

## What it guarantees

- `readInteraction` gives every one of the four states, true or false; it reads `true` only from a boolean
  `true` (and `editable` only from `false`), never from a truthy string.
- A handler sets its state, then calls the handler of the same name in the props, when it is a function,
  with the event; the author's handler is never lost and is called once.
- `set` with the value already held returns the same state object, so React does not render again.
- Only the states named are given handlers: a component whose object styles or `style` prop name `focused`
  alone gets `onFocus` and `onBlur`, not the hover handlers.
- A state that is still true is listened for, also when nothing names it any more (a `style` prop that
  dropped it), so that its end is heard and it does not stay true.
- A press named by the `style` prop is kept from events only where the component moves (an animated one);
  elsewhere a `Pressable` reports it.

## Decisions

- `editable={false}` counts as disabled: on a `TextInput` it is the platform's way to say the field takes no
  input, and it does not set the accessibility state (issue #42, the investigation of React Native 0.88.1),
  so `aria-disabled` alone would miss it. On another component `editable` means nothing and is not given.
- `pressed` is not kept from `onPressIn`/`onPressOut` in a component that does not animate: a `Pressable`
  reports it through its style callback, and for another component the author passes the prop. Keeping it
  from events would need a hook in every pressable, which is what the function `style` avoids. A component
  that animates (the `animated` option, an animation or transition key in its object styles) and names
  `pressed` keeps it from those events: the animated component of the library reads the style of its props
  as a list, so it cannot be given the function. `../styled/styled.ts` decides it when the component is made, and
  `Pressable` calls `onPressIn` and `onPressOut` with the timing of its own `pressed`.
- Every styled component keeps this state, in one hook, so that a `style` prop that names a state does not
  change the hooks of a component.

## Limits

- A state is not heard while nothing names it: a `style` prop that names `hovered` under a pointer that is
  already over the view shows it from the next event.
- A state kept from events starts false: a component made focused (autoFocus) before its first `onFocus`
  reaches the binding is not seen as focused until the next event.
- The events say nothing about how focus arrived: `focused` is any focus, keyboard or touch.
