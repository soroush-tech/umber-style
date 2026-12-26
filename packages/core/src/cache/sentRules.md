# sentRules.ts

Lets a sheet have the rules of the `components` layer that a server sent. `takeSentRules(sheet, take)` is called with the sheet before the cache is made over it; `adoptPage.ts` then calls `take` with the rules of each style element it reads.

## Why it exists

A build that writes base classes to CSS files (`@umber-style/vite-react`) needs the props classes of the server after those files, whenever a file arrives. Its sheet keeps a copy of them there. The cache already finds every style element of a server, now and later, and knows when one applies: a second reader of the page would repeat those rules, and could differ from them.

## The model

```mermaid
flowchart LR
  plugin["a plugin makes the sheet"] -->|"takeSentRules(sheet, take)"| takers["takers: WeakMap by sheet"]
  scan["adoptPage: an element is read"] --> ask{"readSentTaker(sheet)?"}
  takers --> ask
  ask -->|no| nothing["nothing: one lookup for a cache"]
  ask -->|yes| list["listSentRules: the class rules that start with @layer prefix-components"]
  list --> take["take([{ text, classes }, ...])"]
```

A rule is its text, as the server wrote it, and the class names of the prefix in its selectors. The text does not say which of them is the class the rule was made for: `.app-card:hover .app-note` is a rule of the note that names the card. So all are given, and the taker decides.

## Decided

- It is in the internal entry, and not a member of `Sheet` or of `CachePlugin`: an app has no use for it, and the public types stay as they are. The table is shared by the copies of the core in a program, as that of `knownPlan.ts` is.
- Only the `components` layer. The layers of themes and of global rules are below it and that of overrides is above it, and no CSS file holds a rule of theirs, so their place among the files decides nothing. Without layers no rule is given.
- One call for each element, in the order the page has them at the start and in the order of arrival after that.
