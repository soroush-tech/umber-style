# cache.ts

## What it does

`createCache(options)` makes the cache of an engine: it turns styles into class names, writes the rules of
each class once into a sheet, declares theme variables, holds global rules and `@keyframes`/`@property`
rules, and gives back the CSS of the whole sheet or of one page. The file also has the sheets the cache
writes to (`createMemorySheet`, `createDomSheet`), the layer list (`RULE_LAYERS`), and the selector of
the style elements an engine owns (`createStyleSelector`). Every type of the cache API is declared here.

## Why it exists

A runtime engine has three jobs that depend on one another: a class name must come from the style alone
(so the same style gives the same class on the server and in the browser), a rule must be written once,
and the CSS of a page must be knowable. They share state (what is written, which variables are used, what
the page already holds), so they live in one closure. The engine (`createEngine.ts`) makes a cache and
builds themes, sheets and stylers on it; `css.ts`, `extractStyles.ts`, `sheetEntry.ts`, `theme.ts`,
`types.ts` and `umberCache.ts` import its types; `index.ts` exports it. Bindings and `@umber-style/cache`
and `@umber-style/server` build on its public members.

## The logic

```mermaid
flowchart TD
  invoked["css, cssIn, cssWith(values)"] --> memoOn{"hasStyleMemo, no development checks (chosen once)?"}
  memoOn -->|no| entry
  memoOn -->|yes| objects{"every value a style object?"}
  objects -->|no| entry
  objects -->|yes| contents["cssContents: merge, find the class by contents (contentMemo.ts), else compile, name, remember"]
  contents --> reg
  values["registerValues: new declared values of the tokens"] --> forget["empty the repair memo, and the memo of contents of each set of style options with value repair"]
  entry["cssWith"] --> names{"no development checks, and every value a class string?"}
  names -->|yes| memo{"a merge of these names remembered, each name with the same style, its class written?"}
  memo -->|yes| again["registered.set(name, the merged style of then); return what it returned"]
  memo -->|no| sort
  names -->|no| sort["sortClassValues (classValues.ts): styles, raw class names, entries; a handle is a TypeError"]
  sort --> sole{"one entry only, and no 'after'?"}
  sole -->|yes| use["entry.use(layer): its class, written if new"]
  sole -->|no| prep["prepareClass: merge styles, compile to rules for '&', name = prefix-label-hash"]
  prep --> empty{"no rules?"}
  empty -->|yes| raw["return the raw class names"]
  empty -->|no| reg["registered.set(name, merged)"]
  reg --> seen{"name already in insertedIds, and no development checks?"}
  seen -->|yes| ret["return raw names and name; class names alone are remembered"]
  seen -->|no| comp["compileClass: development value checks, then rules for '.name'"]
  comp --> kf["findAnimationNames: write each @keyframes once, outside layers"]
  kf --> once["insertOnce: wrap in layer, insertLayered into the sheet"]
  once --> prune{"pruning on?"}
  prune -->|yes| mark["markUsed: variables in the rules; write @property rules, and add variables to theme classes and the root"]
  prune -->|no| ret
  mark --> ret
```

`insertLayered` writes the layer order statement before the first rule, writes each rule to the sheet,
reports the group to `onInsert`, and asks the dev checker (`checkLater`) to look at the page later. A cache
whose sheet is a style element of its page joins the check of that page that every cache of its prefix
there shares (`joinPageCheck`, `cacheRegistry.ts`), so two caches of one prefix (the engine's own and an
app's `createCache({ key })`) tell each problem once; any other cache with a page (a sheet in memory)
has a check of its own (`createDevChecker`), as before.

Held classes (`cssHeld`) are for a plain style object a component is given from outside, so that a
changing value leaves no class behind:

```mermaid
stateDiagram-v2
  [*] --> Written: writeHeld, rules inserted
  Written --> Waiting: scheduleRelease, setTimeout 0
  Waiting --> Held: hold() counts an element
  Held --> Waiting: last release, count 0
  Waiting --> Removed: flushReleases and count is 0
  Removed --> [*]: rules deleted, class forgotten
  Written --> Permanent: cssWith or an entry makes it later
```

A DOM sheet writes in one of two ways (`createDomSheet`). By `insertRule`, every rule goes into one
element. By text, every rule is the text of an element of its own, so that the document parses that rule
once and never the rules before it again (one element of N text nodes was parsed again for each node,
which grew with the square of N):

```mermaid
flowchart TD
  create["createDomSheet(key, container, speedy): its nonce option"] --> openSheet["openDomSheet(key, container, options, readNonce, onRefuse?)"]
  own["createOwnSheet of a cache with a page"] -->|"readNonce: nonce of the cache, else findPageNonce(page), noting whether it is a script's; onRefuse with the checks"| openSheet
  openSheet --> renamed["warnRenamedOption: hasRuleText in development"]
  renamed --> nothing["nothing is added to the document; the element is claimed at the first rule"]
  nothing --> mode{"speedy?"}
  mode -->|yes| ruleEl["first insert: element of key not written by text, else a new one in container, with readNonce() read once"]
  ruleEl --> insertRule["insert: insertRule into it; remove: deleteRule of the object kept; the element stays"]
  mode -->|no| firstEl["first insert: an empty element of key that no sheet uses, else a new one in container, with readNonce() read once"]
  firstEl --> anchor["anchor = first element"]
  anchor --> ins{"insert: anchor set?"}
  ins -->|yes| intoAnchor["text node into the anchor, anchor cleared"]
  ins -->|no| newEl["new element with data-style and nonce, its text, then after the element of the last rule"]
  intoAnchor --> list["elements[i] holds rules[i]"]
  newEl --> list
  list --> rem{"remove(i): other rules left?"}
  rem -->|yes| drop["element of rule i removed"]
  rem -->|no| keep["element emptied and kept as the anchor: the next rule goes where the rules were"]
  ruleEl --> watched{"onRefuse given? (the checks of a cache)"}
  firstEl --> watched
  watched -->|"yes, after the first rule"| refused{"the element the sheet made has no sheet?"}
  refused -->|yes| warnOnce["onRefuse(nonce): the cache warns once: no nonce found, the nonce of the cache refused, or the nonce of a script refused"]
  refused -->|no| quiet["nothing said, never looked at again"]
```

The rest of the closure, in the order of the file:

- Page reading. When a document exists, the cache scans the style elements of its prefix once, and any
  that arrive later (a `MutationObserver` on `head` and `body`), with `scanStyleText`. An element written
  by text (`elementModes`) is skipped at once: it holds a rule of a sheet of the engine, never one a server
  sent, and one arrives for every rule such a sheet writes. What it finds
  (classes, layer order, `@property` and `@keyframes` rules, theme classes with their variables, global
  rules, root rules) is marked as inserted, so nothing from a server render is written again. Root rules are the exception:
  they are not kept. Those found before the cache declares its root theme wait in `pageRoots`, which every
  declaration of another root theme empties, deleting them. Those of an element that arrives after the
  first declaration are deleted as it is scanned: they come later in the document than the rule of the
  cache, so they would win with the server's values. A theme switched while the page streams (a second
  declaration) would then be undone by a chunk that arrives after the switch, until the next declaration
  (`cache.root.test.ts`, `are removed on arrival after a switch of the theme`). A rule the cache wrote
  itself is the other exception (#91). In a client-side navigation a client component writes its class in
  its render, and the copy that the server components build sends for the same class arrives in the
  commit: the element React hoists for a `<style href precedence>`, or the head element of `NonceStyles`.
  `deleteOwnCopies` deletes, from the sheet of an element that arrives, each top-level rule
  (`classRules` of `scanStyleText`) whose text is a rule that `insertedRules` holds for one of its
  classes, when that class is not held. It does so only when the element comes before every element of
  the cache's own sheet in the page (`isWrittenAfter`), so that the copy kept is the later one, the copy
  that applied (`cache.copies.test.ts`). Before it reads the page,
  `createCache` compares the options stamp of the server with its own and throws on a difference.
- Themes. `insertTheme` registers a theme class. With pruning a class declares only used variables, and
  `markUsed` adds more as rules refer to them, following values that refer to other variables. `insertRoot`
  declares one `:where(:root)` rule in the theme layer; another id replaces it.
- Global rules. `compileGlobal` gives `{ id, rules, animations }`; `insertGlobal` counts insertions per id,
  writes (or takes over from the page) once, and removes the rules when the last holder releases.
- Extraction. `extract` is the whole sheet. `extractPageParts` decides one page from its class names:
  layer order, `@property` rules, `@keyframes` rules, root and theme rules trimmed to the variables the page
  uses, global rules, then class rules; `extractPage` joins the two parts.
- `withStyleOptions` gives a view of the same cache that compiles with other declaration options.
- The document. `cache.document` is the document the cache serves (that of its sheet, else the global one,
  none on a server): what `declareLiveValue` of `liveValue.ts` writes the rule of a value into.
- The nonce. `CacheOptions.nonce` is held as `cache.nonce` (a view of `withStyleOptions` has it too) and
  given to the DOM sheet the cache makes for itself; `createDomSheet` sets it as the `nonce` attribute of
  every element it creates, before the element is in the document, in either way of writing (by text, the
  element of each rule). An element that the document had (a server's, or an empty one) is used as it is. The nonce is in no rule, class name or
  fingerprint: it is for the elements, and the tags of `extractStyles.ts`, `@umber-style/server` and the
  bindings read it from the cache.
- The nonce of the page. The sheet a cache makes for itself (`createOwnSheet`, over `openDomSheet`)
  gives its elements the nonce of the cache, else the nonce of the page (`findPageNonce` of
  `documentNonce.ts`, which also says whether it is a style's or a script's), read once, when the sheet
  makes its first element. `cache.nonce` stays what was
  given. A sheet of `createDomSheet` reads only its own option.
- The refusal of the policy. With the development checks the sheet a cache makes for itself looks, once,
  at the element it made, right after its first rule: no sheet means a content security policy refused
  it (`watchRefusal`). The cache then warns once (key `refused`): with no nonce given and none found on
  the page, that no nonce was found; with a nonce given, that it is not the page's; with the nonce of a
  script of the page, that a page may give its scripts and its styles different nonces. An element made
  with the nonce of a style of the page is not warned about: the page allowed that nonce elsewhere.

## The data

- `merges` (one for each set of style options, on `WrittenAs`): the merges of class names alone (`css(a, b)`,
  `cx`), keyed by layer, label, `after` and the names joined; each entry holds the names, the style each had
  in `registered` then, the merged style, the class and what `cssWith` returned. It is checked by identity:
  a name whose style was set again (a hit, a held class written again) or removed makes the entry stale, and
  it is made again. At most `MERGE_LIMIT` (1000) entries; the oldest leaves first. Measured: about 450 KB for
  1000 entries, the same after 10,000 distinct merges of 10,000 classes (measured with `--expose-gc` on
  the build, for issue 10). Those of the sets of style options with value repair are in `repairingMemos`,
  and `registerValues` empties each of them: a class they hold was made with the declared values of then.
  Without value repair they keep their classes across `registerValues`.
- `contents` (one for each set of style options, on `WrittenAs`, only with `hasStyleMemo` and without the
  development checks): the class of each merged style made of style objects alone, by its layer, `after`
  and contents (`contentMemo.md`). At most `CONTENT_STEP_LIMIT` (10,000) steps, then emptied. Those of
  the sets of style options with value repair are also in `repairingMemos`, and `registerValues`
  empties each of them: a class they hold was compiled with the declared values of then.
- `repairMemo` (one for the cache, shared by every set of style options through `plain`): the repaired text of each
  value that value repair was given, by the value, read and written only when nothing is told (`serialize.md`).
  `registerValues`, the one way the declared values of the tokens change, empties it. At most
  `REPAIR_MEMO_LIMIT` (10,000) values, then emptied.
- `registered`: class name -> merged `StyleObject`. `insertedIds`: what is written or found on the page.
  `insertedRules`: id -> the rules written for it. `animations`: class -> names it uses. `afters`: props
  class -> its base class.
- Class name: `[prefix, label, hash].join('-') + suffix`; the hash is of the rules, plus the layer when it
  is `overrides` and layers are on, plus `after`. Example from `cache.test.ts`: a name with prefix, label,
  hash and suffix. The label there is `toLabelPart(readLabel(merged))` (`cssName.ts`): `a-z`, `A-Z`, `0-9`,
  `_` and `-` are kept, white space at its ends is trimmed and every other code point becomes `-`, so a class
  name never needs an escape (a space would split the class attribute, a `.` or `:` would change the
  selector). `nameClass` is the one place every class name passes; with the development checks a label that
  is written differently is warned about once, with the label as the user wrote it (`readLabel` and the
  messages keep that).
- `ThemeEntry`, `RootEntry`, `GlobalEntry`, `HeldEntry` keep, for each, the variables written, where the rule
  sits in the sheet (so a rule can be replaced or removed), and counts.
- Layers: `theme`, `global`, `components`, `overrides`, from lowest to highest, named `<prefix>-<layer>`.
- `getFullRules(id)`: for a class, the list of `insertedRules` itself (the rules it was written with),
  the same list while the cache holds the class and a new one when a held class let go is written again;
  for a theme class or a root theme (an id of `themeNames`), the list made the first time it is asked for
  and kept in `fullThemeRules` until `registerProperties` changes the `@property` rules, which empties it.
  A theme class and a root theme are named by the hash of what they declare, so their rules change with
  nothing else. A server render asks for the full rules of every class of every element in each render
  (the style elements, `styleElements.ts` of the React binding), and of the root theme with every variable
  of the theme (159 on a design system's page): they were made again each time. `fullThemeRules` holds one
  list for each theme class and root theme asked for, which the cache already keeps for good.

## What it guarantees

- A class's rules are written once; the same style gives the same class; a class made in two layers or
  after two classes is two classes.
- Rules with the same text are never written twice (`@property` rules are keyed by name and text hash).
- The layer order statement is the first rule written, once.
- A remembered merge gives what merging again would give: the same names, each with the same style object,
  merge to the same class, and nothing is remembered with the development checks on.
- The memo of contents of a set of style options with value repair holds no class made before the last
  `registerValues`.
- `extractPage` reads the cache and changes nothing, so pages rendered in any order get the same CSS, apart
  from the root theme, which is the one inserted last.
- Without a document nothing browser-specific runs: the sheet is in memory and nothing is watched. Nothing
  touches a browser global at module top level (`document` appears only as a default read when called).
- A cache over a sheet in a style element is recorded in `cacheRegistry` for its prefix.
- A rule this cache wrote is not applied twice: the copy of it in an element that arrives before the
  cache's own elements is deleted from that element's sheet. Only a rule with the very text the cache
  wrote, of a class the cache wrote itself and does not hold, is touched; the layer order statement, the
  other rules of the element (other classes, global rules, themes, `@keyframes`, `@property`) and the text
  of the element stay. An element left with no rule (or with only its layer order statement) stays in the
  document: React and `NonceStyles` keep it as the element of its `href`, so they do not write it again.
- A prefix that does not match `^[a-z][a-z0-9-]*$` throws.
- A handle of a sheet made from a function of the theme among the values of a class (`apply`, `css()`, the
  styles of `styled`, what a style function returns) is a `TypeError` (`A class (apply, css(), the styles of
  styled): ...`): no theme is known there (`themedEntry.md`).

## Decisions

- A class that is written already is not compiled for its selector again: those rules are made only to be
  written, and `insertClass` writes nothing for a written class. With the development checks they still
  are, because `compileClass` checks the values first (a class a server sent is checked there too). This
  took a hit of a small style from 1.64 to 1.30 us and of the large one from 21.4 to 13.5 us (host, one
  process; with the serializer's changes 0.93 and 7.7 us).
- The merges of class names alone are remembered (`merges`), because a merge redid the merge, both compiles
  and the hash on every call: two classes went from 3.5 to 0.4 us, five from 6.8 to 0.6 us. Only class
  strings are remembered, never a style object, which code may change between two calls; and an entry is
  trusted only while each name still has the very style object it had, so a name made again, removed or
  registered for the first time makes the merge again. The class's `registered` style is then the merged
  style of the remembered call, equal to what merging again gives. Rejected: a memo by the identity of a
  style object (a hit in 0.03 us instead of 0.9): it would keep the class of an object that was changed
  after its first use, which today gives a new class; that is a change of behaviour, not made.
- With `hasStyleMemo` (off by default) a call of style objects alone finds its class by the contents of
  the merged style and is not compiled or hashed; it is merged and registered as every call is, so the
  class, the rules, `registered` and the sheet are what the full path leaves (`contentMemo.md`, with the
  cases it guards against). The compilers choose `cssWithMemo` or `cssWith` once, when they are made, so
  without the option the path is the one before it, with no check added.
- With value repair the memo of contents is used too (it was not, up to 0.7.0), and is emptied, all of
  it, by `registerValues`: a repaired value reads the declared values of the tokens, which reach the
  cache only there, so a class remembered before was made with the values of then. The engine calls it
  once for each base theme, so the memo of a page that keeps its theme stays full. Rejected: keeping
  the declared values a class read with each entry, to empty only what changed; a change of base theme
  is rare, and the memo fills again from the next calls. The memos of style options without value
  repair keep what they hold: their compile reads no declared value.
- `registered` is set again on every call, also on a hit: two styles with the same rules can differ in
  what writes no rule (an empty nested object, a function value), and a later merge of the class name reads
  the style of the last call. Keeping the first one would be faster and is not done.
- The classes of a page are sorted by keys made once for each class, not in each comparison (the keys are
  distinct, so the order is the same).
- Pruning is the default: a theme class holds only variables a rule uses, so a page does not carry tokens it
  never reads. Without pruning every variable is declared.
- The class name is made from rules compiled without vendor prefixes (`naming`), so the name is the same
  with or without them.
- Two ways of writing to the DOM, text and `insertRule`, never share one element: changing the text of
  an element parses it again and drops inserted rules (the comment at `elementModes`). Text is the default
  outside production because it keeps `textContent` readable.
- Written by text, one element for each rule, not one text node for each rule of one element: a change of
  the text of an element parses all of it again. A later element is put right after the element of the
  sheet's last rule, so the rules of a sheet stay together and in the order of `rules`. Two sheets of one
  key never share an element (each element holds one rule of one sheet): a text sheet takes only an empty
  element that no sheet marked, and a second sheet of the key starts in the container.
- A DOM sheet finds or makes its element when its first rule is written, not when it is made, in both
  ways of writing: a cache or a sheet that writes nothing adds nothing to the document. Before, a style
  made at the top of a module with no nonce put an empty element with no nonce in the page at once, and a
  cache of the same key that had the nonce (a registry's, under a `CacheProvider`) found it and wrote into
  it, under a strict policy into an element the browser had refused. The element goes where it went (the
  end of `container`, at the time of the first rule now, so after what came into the container since the
  sheet was made). An empty element of the key that the page placed is still used and still not made by
  the engine; it goes to the first sheet of the key that writes, which may be one made after another
  sheet of the key. What reads the document needs no element of the sheet: `sheet.document` is the
  document of the container, the page is read and watched as before (the element, when it comes, is one
  the watch skips or finds empty), and `findCache` reads the cache by its document. Written with
  `insertRule`, the element stays when the last rule is removed, as the anchor of a text sheet does, so
  that a sheet is in one element for its whole life.
- When the last rule of a text sheet is removed, its element stays, empty, as the anchor of the next rule,
  rather than a reference to its neighbours, which other code may move or remove. The anchor is marked
  `text`, so no other sheet takes it.
- `speedy` (true: `insertRule`) is the name of the option, the one boolean without `is` or `has`, because
  it is what apps already pass. It is not in the fingerprint: the two ways of writing give the same rules,
  so a server and a browser of different modes hydrate as before. `createCache` and `createDomSheet` call
  `warnRenamedOption` for `hasRuleText`, its name before 0.3.0, which is not read.
- `elementModes` and `writtenText` keep their shared keys (`@1`): a copy of the core of an earlier release
  reads them, and skips the text nodes of `writtenText` when it scans an element written by text. This
  copy never scans such an element, so it only adds to `writtenText`.
- A copy of a rule the cache wrote is deleted from the element that arrives, never from the cache's own
  sheet: the cache keeps no place for a permanent class it wrote, and its copy is the later one where the
  cache's elements come last in the head (where React and `NonceStyles` put theirs before them), so the
  cascade is what it was with both copies. Where the arriving element comes after them both copies stay.
  The copy of a held class stays: the cache removes the class when nothing holds it, and the server's
  element would then have no rule. Rejected: deleting, at start-up, from a later element of the page a
  rule that an earlier one holds (the two copies of the first HTML of a request with no nonce, React's
  element and the registry's): it needs a record of the text of every rule of the page for as long as the
  page lives, and it keeps the earlier copy, which moves the rule before the rules between them (a props
  class of the server, after its base class), so it changes what applies.
- A held class is removed after one macrotask, so a class let go and held again in the same task stays.
- The sheet decides removal: without `remove` every class is permanent and global rules stay.
- Keyframes live outside every layer (an at-rule that is not a layer's to hold).
- The nonce of the page is read by the cache's own sheet, not by `createDomSheet`: a sheet an app makes
  carries what the app gives it, as before. It is read from elements the page already applied (a style
  element with a sheet, then a script), never from an element the policy refused, and only the engine's
  own rules go into the element that carries it, so it lets in nothing the policy did not allow already
  (`documentNonce.md`).
- The refusal is checked once, on the first element the sheet made, and only with the development checks:
  a production cache does no work for it. A nonce given to the cache that the page refuses is warned
  about and kept: the engine does not try another one.

## Limits

- A sheet without `remove` cannot release held classes or global rules; they stay and count as written.
- Copies between two elements of the page are not deleted: the first HTML of a request with no nonce
  under `StyleRegistry` holds the rule of a class that a server component and a client component both
  render twice, and the page keeps both after hydration. A copy is deleted only when the watch reads the
  element, after the commit: for that moment both apply. A copy of a held class, of a `@keyframes` rule,
  of a theme class or of a global rule stays, and so does every copy when the browser kept another number
  of rules than the text holds, when the cache's sheet is not in the page, or when the arriving element
  comes after the cache's elements.
- A nonce is set only on a style element the sheet creates. Written with `insertRule`, the sheet uses the
  element of a server when there is one, which carries the server's nonce or none; the cache does not check.
  `options.nonce` is not read when a `sheet` is given, nor the nonce of the page.
- The nonce of the page is read once, at the first element: a page that gets its nonce later (no applied
  style element or script with one yet) gives the elements of that sheet none.
- A refused element made with the nonce of a style of the page is not warned about, and only the first element of a
  sheet is looked at. Written with `insertRule` into a refused element, each rule is also reported as
  rejected by the browser (the element has no sheet to insert into).
- A text sheet puts a new element after the element of its last rule. If other code removed that element
  from the document, the new one is not put in the document, and its rule is not on the page.
- A copy of the core of an earlier release that writes by text takes any element marked `text`, so it can
  put its rules into an element of a sheet of this copy, which removes them with its own rule.
- Page global rules whose rule objects cannot all be matched to the page are left in place when released
  (`removeGlobal`, `removeHeld` return without deleting).
- The root theme of a page is the one in the sheet; one cache that renders pages with different root
  themes must render and extract one page before the next (doc comment of `extractPage`).
