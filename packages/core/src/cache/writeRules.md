# writeRules.ts

## What it does

`createRuleWriter(state)` makes what writes rules into the sheet of a cache: the layer order statement
(`insertLayerOrder`), a rule once under an id (`insertOnce`), the theme classes (`insertTheme`) and the root
rule (`insertRoot`) with the variables used so far, the `@property` rules (`registerProperties`), the
`@keyframes` rules (`writeKeyframes`, `insertKeyframes`; with plugins, one for each name an animation has
under their conditions, all under the id of its name) the rules of a class after the animations it
uses (`insertClass`), and the global rules (`compileGlobal`, `insertGlobal`, below). `markUsed` adds variables to what is used and writes what that makes needed.

## Why it exists

These functions call one another: a rule written marks its variables as used, which writes the `@property`
rules and the variables of every theme class that has them, which writes rules. They share the sheet, the
ids of what is written and the places of the rules in the sheet, so they are made together, and the parts
that make classes, hold them and write global rules are given the few they need.

## The logic

```mermaid
flowchart TD
  once["insertOnce(id, rules, layer)"] --> seen{"id already inserted?"}
  seen -->|yes| no["false"]
  seen -->|no| wrap["wrapInLayer; remember the rules under id"]
  wrap --> layered["insertLayered: layer order first, then each rule into the sheet; onInsert; checkLater"]
  layered --> prune{"pruning?"}
  prune -->|yes| mark["markUsed(the variables of the rules)"]
  prune -->|no| yes["true"]
  mark --> fresh{"new variables?"}
  fresh -->|yes| props["writeProperty of each: the @property rule, once"]
  props --> themes["writeTheme of each theme class that declares them: replace its rule or append"]
  themes --> root["writeRoot: the root rule again with every variable written so far"]
  fresh -->|no| yes
  root --> yes
```

A class is written by `insertClass`: the `@keyframes` rules of the animations its rules use first
(`findAnimationNames`, `writeKeyframes`), then the rules in their layer. A theme class (`insertTheme`) with
pruning registers what it declares and writes only the variables in use; the first rule carries its
color-scheme. `insertRoot` makes one root theme the one in the sheet: the rules of the page that stand for
the server's root theme are deleted the first time, the rule of another id replaces the old one (removed
where the sheet can remove, else written again after it).

## The data

The places of the rules (`index` of a theme class and of the root entry, `indexes` of a global set and of a
held class) are positions in `sheet.rules`; `removeAt(remove, index)` removes one and moves down every place
after it, so the sheet's own `remove` is never called without it.

## What it guarantees

- The layer order statement is written once, before the first rule, unless a server render marked it.
- A rule is written once for each id; an `@property` rule is keyed by name and text hash, so a changed one is
  written after the old one and wins.
- With pruning a theme class declares the variables that rules use, and more as they become used, in place of
  its rule when the sheet can replace and as a rule of its own otherwise; each addition is reported to
  `onInsert` as a rule of its own.
- After a `resetForTests` (`resetEpoch.md`) the first insert of a root or theme set, `markUsed` or page extraction calls `forgetRoots` once: the root and the theme sets are dropped (their rules removed where the sheet can remove) and the cache has none, as a new one.
- `insertRoot` of the id that is the root does nothing, except that a declaration by the app (no
  `isRendered`) makes the root the app's: a render declaring it again does not take that back.

## Decisions

- Pruning is the default: a theme class holds only variables a rule uses, so a page does not carry tokens it
  never reads. Without pruning every variable is declared.
- Keyframes live outside every layer (an at-rule that is not a layer's to hold).
- A class that is written already writes nothing in `insertClass`, so the rules of its selector need not be
  compiled again (`makeClass.md`).
- `forgetRoots` is lazy and keyed by a shared count, not pushed by a list of caches: a list would keep every cache alive, and the registry of caches cannot be walked. `roots` (the content of each id) is kept: the same id is the same content.
- Every rewrite of the root rule is reported under a name of its own (`<id>-<hash>`), so that what collects
  the reports (a server's registry) takes it again.

## Limits

- A sheet without `replace` appends the added variables of a theme class as rules after the first one.
- A sheet without `remove` cannot remove the old root rule: the new one, later in the sheet, wins.

---

# Global rules (inside `createRuleWriter`)

### What it does

The same factory makes `compileGlobal` and `insertGlobal`. `compileGlobal(styles)`
gives `{ id, rules, animations }` for global styles (selectors and at-rules): the rules in the `global` layer,
the id `<prefix>-global-<hash>` of their text, and the animation names they use; nothing is written.
`insertGlobal(rules, options)` writes them after the `@keyframes` rules they use, counts the insertion, and
returns the function that releases it.

### Why it exists

Global rules are not a class: they are held by whoever inserted them (the app, or a component), and removed
when the last holder lets go. The page may already have them (a server render), in which case they are taken
over and not written.

### The logic

```mermaid
flowchart TD
  insert["insertGlobal(global, options)"] --> held{"globals has the id?"}
  held -->|yes| count
  held -->|no| write["writeGlobal"]
  write --> kf["writeKeyframes of the animations the rules use"]
  kf --> arrived{"the page has all the rules?"}
  arrived -->|no| read["readArrived: read the elements that arrived and were not reported yet"]
  arrived -->|yes| take
  read --> take["takePageRules: the rules of the page, so that no other set takes them"]
  take --> page{"all found?"}
  page -->|no| put["layer order, then each rule into the sheet; onInsert; checkLater"]
  page -->|yes| mark
  put --> mark["register the entry in globals, then markUsed of the variables in the rules"]
  mark --> count["count++, appCount++ unless isRendered"]
  count --> release["the release function: count--; at 0 removeGlobal"]
  release --> rem{"page rules all found, or the sheet can remove?"}
  rem -->|yes| del["delete the page rules, remove the sheet's rules from the last"]
  rem -->|no| stay["the rules stay and count as written"]
```

### The data

`GlobalEntry` (`cacheState.ts`): `count`, `appCount` (the insertions that are for the app, not `isRendered`:
while there is one, the set is part of every page), `rules`, `animations`, `indexes` (where each rule this
cache wrote is in the sheet) and `pageRules` (the browser's object of each rule taken over from the page, or
undefined where it cannot be told). `pageGlobals` is the global rules of the page by their text.

### What it guarantees

- Rules of one id are written once and counted: each insertion adds one, each release takes one, and at none
  the rules are removed from the sheet (the `@keyframes` rules stay).
- Rules that the page has are taken over, not written, and removed from the page when released.
- A set with no rules counts as on the page: it writes nothing, not even the layer order.
- A release function works once.

### Decisions

- The style elements that arrived since the page was last read are read before a set is written
  (`readArrived`): React puts an element in the head in a commit, and the watch reports it after it.
- The entry is registered in `globals` before `markUsed` runs. Marking a variable no rule used before can
  write the root rule anew (removed, then written at the end), which moves down the places of every entry
  in `globals`, `held`, `themes` and `root` through `removeAt`; an entry not yet registered would keep places
  one too high, and its release would remove the rule after its own. The other holders are safe: a held
  class sets its entry before `insertClass`, and a theme or the root sets its place after `insertLayered`,
  which never marks.

### Limits

- A sheet without `remove`, and rules of the page whose place the browser does not show, keep the rules: they
  stay and count as written.

## The root set and the nested set

`insertRootSet(id, blocks)` is what `insertRoot` is made of: a root theme alone is a set of one block on
`:where(:root)`. A set has one `RootEntry` (`written`: the variables in use; `indexes`: where each of its
rules is in the sheet, one with layers, one for each block without). `markUsed` grows every entry: the root
and each nested set, writing a block only with the variables it declares. A rewrite removes every rule of the
entry (last first) and writes them again, so the places of the rules after them are moved down. A set of
another id replaces the root set, and takes the `isRendered` of its call (`RootInsertOptions`: a render, the
outermost provider of a server render, says so; the app does not); `insertThemeSet(id, blocks)` registers the set of a nested provider and
keeps it for good, like a theme class. The same id again does nothing in both.

## Live values

`compileGlobal` and `writeKeyframes` give the text of their rules to `rootLiveRules` (`../theme/liveClass.ts`):
a global rule or a keyframes step is read by any element, so a live value in it keeps its rule on `:root` in step
(`../theme/liveValue.md`).
