# themeChoices.ts

## What it does

`useProviderChoices` reads the choices of a provider (its `choices` prop, else those from above), checks the one
for the switch it holds, and wraps what is below in the context of them. `useGivenName(key)` is what
`useSwitchTheme` shows on a server and while hydrating.

## Why it exists

A server has no store: what it knows of a choice has to come down the tree, per request, so that two renders at
the same time never see each other's. Both providers of the client build and the hooks read it, and the server
build reaches them as client modules, so the context is here, in a folder that imports no provider and no hook.

## The logic

```mermaid
flowchart TD
  provider["a provider: choices prop"] --> own{"given?"}
  own -->|yes| choices["its own"]
  own -->|no| above["those of the context above"]
  choices --> any{"any choices?"}
  above --> any
  any -->|no| empty["the context holds nothing"]
  any -->|yes| switch{"does the provider hold a switch?"}
  switch -->|yes| name["names[key] = controlled name, else readGivenChoice"]
  switch -->|no| pass["pass the names on"]
  name --> context["context: choices and names"]
  pass --> context
  context --> hook["useGivenName(key): names.get(key)"]
  name --> snapshot["given: the server snapshot of useSwitchName"]
  choices --> script["scriptChoices: none for a controlled provider"]
```

## What it guarantees

- With no `choices` anywhere every value here is undefined.
- **`choices` counts at the first render of a provider only** (kept in state). It says what the server rendered;
  after that the store is the truth, so a later value (a refresh, a server action) changes no name, attribute or
  theme. A part of the page that hydrates after the value changed still reads the first one, which its HTML was
  made from. A provider that the browser mounts later reads the store: `useSyncExternalStore` takes the server
  snapshot only on a server and while hydrating.
- The context provider is always rendered, so a prop that comes or goes never remounts the subtree.
- The context is made on first use; nothing here calls React when the module loads.
- A hook outside the provider of a switch sees no name for it, on the server and in the hydration alike.

## Decisions

- **The names are in a `Map`**, so a `switchKey` such as `constructor` finds no inherited member.
- **A controlled provider gives its `theme` to the hooks** (only where choices were given), and gives its script
  no choices: a script that corrects would write the default over the controlled name.
- **The context is shared by every copy of the binding** (`readSharedState`, `react.theme-choices@1`).

## Limits

- The choices are not checked against what another provider of the same switch key holds.
