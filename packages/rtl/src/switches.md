# switches.ts

## What it does

`RtlOptions`: one boolean switch for each kind of flip, all on but `urls`. `readSwitches(options)` gives
every switch its value (a switch given as undefined keeps its default); `createName(base, switches)` gives
the name of a plugin: `base`, then each switch that differs from its default (`rtl:margin=false`).

## Why it exists

`rtl()` (`index.ts`) is one plugin for every platform: its web part and its `native` member (`nativeFlips.ts`)
read the same switches; this file reads them and names the plugin in one place.

## The logic

```mermaid
flowchart LR
  options["RtlOptions"] --> read["readSwitches: each, or its default"]
  read --> name["createName(base, switches)"]
  name --> stamp["base, or base:switch=value,..."]
```

## What it guarantees

- A switch not given, or given as undefined, has its default.
- The name changes with any switch that differs, so that two settings never share a stamp.

## Limits

- It does not say what a switch does: the rules are in `index.ts` (web) and `nativeFlips.ts` (React Native).
