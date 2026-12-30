# adoptPage.ts

## What it does

Reads what a server wrote into the page, and keeps reading as more arrives. `readPage(options)` is the
document a cache serves (that of its sheet, else the global one, none on a server). `readStampDifference`
compares the stamp of the options that the server wrote with the cache's own and says what differs, or `''`.
`adoptPage(state, page, markUsed, plugins)` scans the style elements of the cache's prefix once (`scanStyleText`),
then every one that arrives later (a `MutationObserver` on `head` and `body`), and marks what it finds as
inserted, so nothing from a server render is written again.

## Why it exists

A page that was rendered on a server already holds the classes, the theme classes, the `@property` and
`@keyframes` rules and the global rules the client would write. Writing them again would double the CSS and
break hydration of the cascade. The page may also change after the cache started (streamed content, a
framework fetching a route), so it is watched.

## The logic

```mermaid
flowchart TD
  start["adoptPage(state, page, markUsed, plugins)"] --> first["scan each element of the selector"]
  first --> watch["observe head and body (or the root, until there is a body)"]
  watch --> arrive["a style element arrives"]
  arrive --> scan["scan(element)"]
  scan --> text{"written by text, or seen, or media 'not all'?"}
  text -->|yes| skip["skip"]
  text -->|no| found["scanStyleText: classes, layer order, @property, @keyframes, themes, global rules, root rules, variables"]
  found --> absorb["absorb: mark them as inserted; themes get isSent; markUsed(variables)"]
  absorb --> globals["pageGlobals: the text of each global rule, with its browser object"]
  globals --> roots{"has the cache declared its root theme?"}
  roots -->|no| wait["pageRoots: the server's root rules wait for the declaration"]
  roots -->|yes| del["delete them now: they would win with the server's values"]
  del --> copies
  wait --> copies["deleteOwnCopies: rules this cache wrote itself and keeps, when its own elements come after"]
  copies --> taker{"has a plugin takeServerRules, and does the element have a sheet?"}
  taker -->|yes| give["listComponentRules (scanStyleText.ts): each such plugin gets the rules of the components layer, with the sheet of the cache"]
  taker -->|no| done["done"]
```

## The data

`pageThemes` (the variables each theme class declares on the page), `pageGlobals`, `pageRoots`, and the
`scanned` set of elements are what it adds to. `readArrived` (assigned here) reads the records the observer
has not reported yet, for `insertGlobal`.

## What it guarantees

- An element written by text (`elementModes`) is skipped at once: it holds a rule of a sheet of the engine,
  never one a server sent, and one arrives for every rule such a sheet writes.
- Root rules are not kept: those found before the cache declares its root theme wait in `pageRoots`, which
  every declaration of another root theme empties, deleting them; those of an element that arrives after the
  first declaration are deleted as it is scanned. A theme switched while the page streams would otherwise be
  undone by a chunk that arrives after the switch (`cache.root.test.ts`, `are removed on arrival after a
  switch of the theme`).
- A rule this cache wrote is not applied twice (#91). In a client-side navigation a client component writes
  its class in its render, and the copy that the server components build sends for the same class arrives in
  the commit: the element React hoists for a `<style href precedence>`, or the head element of `NonceStyles`.
  `deleteOwnCopies` deletes, from the sheet of an element that arrives, each top-level rule (`classRules` of
  `scanStyleText`) whose text is a rule that `insertedRules` holds for one of its classes, when that class is
  not held. It does so only when the element comes before every element of the cache's own sheet in the page
  (`isWrittenAfter`), so that the copy kept is the later one, the copy that applied
  (`cache.copies.test.ts`). Only a rule with the very text the cache wrote is touched; the layer order
  statement, the other rules of the element and its text stay. An element left with no rule stays in the
  document: React and `NonceStyles` keep it as the element of its `href`.
- An element that a content security policy refused has no sheet. Its rules are not given to a plugin, which
  could apply them past the policy.
- `takeServerRules` of a plugin (`../style/plugins.md`) is called once for each element that is read, in the order
  of the page at the start and in the order of arrival after that, also with an empty list. Whether a plugin has
  the member is looked up once for the cache; with none the rules are not listed.
- Before it reads the page, `createCache` compares the options stamp of the server with its own. On a difference
  the page is not read at all (`refusedCache.md`).

## Decisions

- A copy of a rule the cache wrote is deleted from the element that arrives, never from the cache's own
  sheet: the cache keeps no place for a permanent class it wrote, and its copy is the later one where the
  cache's elements come last in the head (where React and `NonceStyles` put theirs before them), so the
  cascade is what it was with both copies. Where the arriving element comes after them both copies stay.
  The copy of a held class stays: the cache removes the class when nothing holds it, and the server's element
  would then have no rule. Rejected: deleting, at start-up, from a later element of the page a rule that an
  earlier one holds (the two copies of the first HTML of a request with no nonce, React's element and the
  registry's): it needs a record of the text of every rule of the page for as long as the page lives, and it
  keeps the earlier copy, which moves the rule before the rules between them (a props class of the server,
  after its base class), so it changes what applies.
- A style element of React's stream waits in the body with `media="not all"` until its boundary is revealed,
  and is then moved to the head, which parses its rules again: it is read there.

## Limits

- Copies between two elements of the page are not deleted: the first HTML of a request with no nonce under
  `StyleRegistry` holds the rule of a class that a server component and a client component both render twice,
  and the page keeps both after hydration. A copy is deleted only when the watch reads the element, after the
  commit: for that moment both apply. A copy of a held class, of a `@keyframes` rule, of a theme class or of a
  global rule stays, and so does every copy when the browser kept another number of rules than the text
  holds, when the cache's sheet is not in the page, or when the arriving element comes after the cache's
  elements.
