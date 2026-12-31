# themeChoices.ts

## What it does

`provideChoices` reads the choices of a provider (those injected from above, else those of the plugin of
`configure`, `readRenderChoices`), checks
the one for the switch it holds, and provides them to what is below. `injectGivenName(key)` is what the ref of
`useSwitchTheme` starts from.

## Why it exists

A server has no store: what it knows of a choice has to come down the tree, per render, so that two renders at
the same time never see each other's.

## The logic

```mermaid
flowchart TD
  provider["a provider"] --> above{"injected from above?"}
  above -->|yes| choices["those"]
  above -->|no| plugin["readRenderChoices(), in setup"]
  plugin --> choices
  choices --> any{"any choices?"}
  any -->|no| nothing["nothing is provided"]
  any -->|yes| name["names[key] = controlled name, else readGivenChoice; provide choices and names"]
  name --> server{"on a server, or hydrating (the vnode has its element)?"}
  server -->|yes| ref["the first value of the stored ref, and of useSwitchTheme's (injectGivenName)"]
  server -->|no, mounted by the browser| store["undefined: the store is read once mounted"]
  choices --> script["scriptChoices: none for a controlled provider"]
```

## What it guarantees

- With no choices anywhere every value here is undefined.
- A composable outside the provider of a switch sees no name for it, on the server and in the hydration alike.

## Decisions

- **Read once, in `setup`**: the choices say what the server rendered, so a later value changes nothing.
- **A component that the browser mounts takes no name from them** (a navigation may come after the store has
  changed). Vue has no server snapshot, so this is told by the server's context (`ssrContextKey`) and by `vnode.el`, which hydration sets
  before `setup`.
- **The names are in a `Map`**, so a `switchKey` such as `constructor` finds no inherited member.
- **A controlled provider gives its `theme`** to the composables (only where there are choices), and its script
  no choices: a script that corrects would write the default over the controlled name.
- **The key is shared by every copy of the binding** (`readSharedState`, `vue.theme-choices@1`).

## Limits

- The check reads `vnode.el`, which is how Vue hydrates rather than a documented API of it.
