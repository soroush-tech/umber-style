# pluginTypes.ts

## What it does

Types only: the contract between the binding and a plugin of `configure({ plugins })`. `NativePlugin` is a `name`
with an optional `native(style, context)` and an optional `nativeSides(style, context)`. `NativePluginContext` is
what it is told: `dir` (a `NativeDirection`) and `isAlignMirrored`.

## Why it exists

The binding knows no package of direction. It gives a plugin a style and the direction, and takes what comes back.
These types are all that the two share. `types.ts` was at the limit of lines, and this is a concern of its own.

## The logic

```mermaid
flowchart LR
  styles["the styles of a component, the entries of useStyle"] --> native["native(style, context)"]
  prop["an object of the style prop, a step of an animation"] --> sides["nativeSides(style, context)"]
  native --> out["the style for the direction"]
  sides --> out
```

## What it guarantees

- Both members are optional. Only a plugin with `native` is run at all (`readNativePlugins`, `styled/nativePlugins.ts`).

## Decisions

- Two members, not one with a flag: a component of an app often passes a style that it resolved on as the `style`
  prop of another. `native` over it again would flip a transform back. `nativeSides` changes keys that name a side
  and no value, and a style it made has none of those left, so a second run changes nothing.
