# themeSetBlocks.ts

## What it does

Writes the CSS of a theme set from its settings and the declarations of each name: `createRootSetBlocks` for the
outermost provider, `createNestedSetBlocks` for a nested one (following the page, or with a switch of its own),
`createThemeSetRules` for a page that cannot ask the cache, and `hashThemeBlocks` and `wrapRule` beside them.
The settings come from `themeSet.ts`.

## Why it exists

Every binding, and both builds of React, must write the same text for the same set, so the blocks are made here
once, apart from the reading of the props.

## The logic

```mermaid
flowchart TD
  settings["settings and declarations of each name"] --> where{"outermost?"}
  where -->|yes| root["the default with :where(:root) and its name, a block per other name"]
  root --> follows{"the device followed?"}
  follows -->|system default| media["a dark block for a root with no attribute"]
  follows -->|named default| marked["a dark and a light block on the element marked system"]
  where -->|no| kind{"switchKey?"}
  kind -->|yes| panel["a rule for each name on the class, pruned to what differs, and the same media or marked blocks"]
  kind -->|no| follower["the class with no attribute, a scope for each other name, and scopes for system"]
```

## What it guarantees

- **Each theme's variables are written once** (#305): the block of the default theme is also the one of its name
  (`:where(:root),:root[attr="<default>"],...`, and for a switch with a system default `.class[attr="light"],
  .class:not([attr])`). Only the copies under a media query repeat.
- **With the device not followed there is no `prefers-color-scheme` rule.**
- Under a named default `system` is a value of the attribute and two media rules pick the theme, so no script
  resolves a name. A follower has them in a scope of the marked element.
- A following provider declares a color scheme only when `colorSchemes` was given; a switch always does.
- A switch writes a variable only when it is not the same in every name and in every state of the provider above.
- The ids are named by what the blocks write (`hashThemeBlocks`).

## Decisions

- A follower's blocks of another name are in `@scope` from the nearest element with that attribute to the next
  one that has one, so a follower inside a switch follows that switch.
- Rejected: a bare `:host` rule. A shadow host takes the page's theme because custom properties inherit; a
  `:host([attr])` block exists only so that a host can carry the attribute itself.

## Limits

- Followers inside a switch that follows the device under a system default see the page's attribute, since the
  switch has none.
