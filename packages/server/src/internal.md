# internal.ts

The entry `@umber-style/server/internal`: what a sibling package needs and an app never does. It re-exports
`setChoiceSource` (`choiceSource.md`), for the Nuxt module, and the type `ThemeChoices` that its declaration names. It promises nothing between releases.

```mermaid
flowchart LR
  choiceSource["choiceSource.ts"] --> entry["internal.ts"]
  entry --> nuxt["@umber-style/nuxt"]
```
