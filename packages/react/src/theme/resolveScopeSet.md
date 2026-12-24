# resolveScopeSet.ts

## What it does

Completes the theme set that the browser part of a server components provider (`ProviderScope`) was sent, once the
tree shows the set above it. A follower (a nested provider with `themes` and no `switchKey`) given no `defaultTheme`
reaches the browser with its default open, since the server cannot see the provider above; here it takes the
default of the set above (`completeThemeSet` of the core), and the browser makes the rules of the result.

## Why it exists

`ProviderScope.tsx` is over its size limit with this in it, and the same function is what the test stand-in of the
server build (`vitest.providerScope.ts`) plays, so one place owns the outcome.

## The logic

```mermaid
flowchart TD
  theme["ScopeTheme"] --> has{"theme.set?"}
  has -->|no| none["undefined: a provider with one theme"]
  has -->|yes| complete["completeThemeSet(settings, inheritedDefault, inheritedSystem): TypeError if no default can be had"]
  complete --> given{"default and system as the server sent them?"}
  given -->|yes| same["the theme as sent"]
  given -->|no| rename["class id + hash of the default and system, className renamed to it; given = plains of the default name where it was open"]
```

## Decisions

- A follower whose default or `system` was inherited gets a class id named by them too. The rules of a class depend
  on them (which name has the plain `:not([attr])` block, and whether the device is followed), and a `<style href>` is told by its id: the same props
  under a page and under a switch area with other defaults would otherwise share one element, and one of them
  would show the other's rules.
- The server sends the first name's plain theme as `given` for such a provider; the default's is read here from
  `plains`.
