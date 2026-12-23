# deviceScheme.ts

## What it does

`readDeviceDark()` says whether the device prefers dark, and `watchDeviceScheme(listener)` calls the listener
when that changes and returns what stops it. Both read `matchMedia('(prefers-color-scheme: dark)')`.

## Why it exists

While a switch follows the device (`'system'`), CSS does it alone: the media rules of the theme set apply to a
page with no attribute. What JavaScript reads (`useTheme()`) has to be told the same, in every web binding, so
the read and the subscription are written once. React Native asks the platform's own `Appearance`.

## The logic

```mermaid
flowchart TD
  ask["read or watch"] --> has{"matchMedia exists?"}
  has -->|no| light["light; nothing to watch"]
  has -->|yes| query["the query of the dark preference: its matches, or its change event"]
```

## What it guarantees

- Nothing is read when the module loads, so a server can load it.
- With no `matchMedia` (a server, a test environment) the answer is light and no listener is added.
