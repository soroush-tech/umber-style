# motion-hooks.ts

## What it does

Re-exports `@umber-style/motion/react-hybrid`: every motion hook of the platform. It is the entry `react-hybrid-umber/motion/hooks`.

## Why it exists

`/motion` is the builders of motion, which need no framework; the hooks are at `/motion/hooks`, the same path
in the package of every platform. Each hook also has a path of its own (`hooks/README.md`).

## The logic

```mermaid
flowchart LR
  app["import from react-hybrid-umber/motion/hooks"] --> file["motion-hooks.ts"] --> motion["@umber-style/motion/react-hybrid"]
```

## What it guarantees

- The same values and types as `@umber-style/motion/react-hybrid`, with the same identity, under every export condition of motion.
