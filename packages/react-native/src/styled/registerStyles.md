# registerStyles.ts

Gives resolved object styles to the platform's `StyleSheet.create`, and keeps out of it the ones it
must not take. `styled` calls it for its fixed and window styles, and `StyleSheet.create` of the
binding for the entries of a sheet.

The platform owns what it is given: on a phone `create` returns the objects (and freezes them in
development), on the web build of an app it validates them, deletes the keys it refuses from the same
objects, and turns them into classes. Two kinds of style are kept as they are, whole:

- one with a length in `em`, which is not the platform's value yet and is resolved in each render;
- one with an animation or transition key (`isMotionKey`, the test the animated driver uses; only a
  styling with the `animated` option keeps such keys). The web build refuses `animationName`, and the
  animation library reads these keys from the style itself.

A kept style is one object, made once, as a registered one is: the entry and the list a component is
given have the same shape either way. Rejected: registering the rest of a moving style and adding the
motion keys as a second object, which a sheet entry, being one object, cannot hold.

On the web build a kept style is treated as a function style is, not compiled to classes.

```mermaid
flowchart TD
  P["resolved styles by name"] --> Q{"a length in em, or a motion key?"}
  Q -- yes --> K["kept as it is"]
  Q -- no --> C["platform StyleSheet.create"]
  K --> R["entries by name"]
  C --> R
```
