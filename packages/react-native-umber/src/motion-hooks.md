# motion-hooks.ts

## What it does

Re-exports `@umber-style/motion/react-native`: every motion hook of the platform. It is the entry `react-native-umber/motion/hooks`.

## Why it exists

`/motion` is the builders of motion, which need no framework; the hooks are at `/motion/hooks`, the same path
in the package of every platform. Each hook also has a path of its own (`hooks/README.md`).

## The logic

```mermaid
flowchart LR
  app["import from react-native-umber/motion/hooks"] --> file["motion-hooks.ts"] --> motion["@umber-style/motion/react-native"]
```

## What it guarantees

- The same values and types as `@umber-style/motion/react-native`, with the same identity, under every export condition of motion.
