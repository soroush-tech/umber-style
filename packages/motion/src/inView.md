# inView.ts

## What it does

The observer behind the fallback of `on('enter')`: it sets `data-umber-in-view` on an element when it
enters the viewport, which is what starts the paused animation of the fallback (`trigger.ts`).

## The model

- **The stylesheet is the source of truth, not the handler.** The fallback rule exists exactly in the
  browsers that need it: `@supports not (timeline-trigger: --x view()) { .m-abc[data-umber-in-view] {...} }`.
  There the block applies and its rules are in the CSSOM. The runtime scans `document.styleSheets` and
  `document.adoptedStyleSheets`, where the run time of a build plugin writes its rules
  (into every grouping rule: `@supports`, `@media`, `@layer`), takes each style rule whose selector, in
  each part of a comma list, ends with `[data-umber-in-view]`, and strips the suffix: what is left is the
  selector of the elements to watch. It skips a sheet whose `cssRules` throws (another origin). In a
  browser with the native trigger nothing starts it but `observeInView()`. Once it runs there the rules are
  found all the same and the attribute is set; it changes nothing, since the rules that read it are inside
  the block that such a browser ignores.
- **Why not the selector the handler is given.** The core calls the handler with `&` and, at insertion,
  with the real selector. On a page whose CSS came from the server the browser's cache already holds the
  rule, so only the `&` call happens: registering it would watch `:scope` and never the real class. The
  sheets have the real class on every page, server-rendered or not.
- **It starts itself, from two places.** `enterTrigger()` (so each call of `on('enter')`) starts the
  runtime when it is not running and the browser has no native trigger
  (`CSS.supports('(timeline-trigger: --x view())')`, the condition of the fallback block). It also makes
  the value of `animation-trigger` a marked value with a handler, as `dir()` does: the handler writes
  the declaration, starts the runtime under the same condition and asks for a scan (also of a running
  observer, whatever the browser), and ignores the selector. The handler alone is
  not enough: a cache runs it only when it writes the rule as text in the browser, and a rule that a
  build compiled into a CSS file, or that only a server wrote, is never written there. The call alone is
  not enough either: a rule written later needs its scan.
- **A style function that a build compiled.** A base that a build gives a plan has its class from the
  build, and the browser does not run its style functions, so an `on('enter')` inside one would never be
  called there. The handler says `hasBrowserEffect: true`, and the build gives no plan to a base that is a
  function and holds such a value: the browser runs it, `on('enter')` is called, the observer starts.
  `fixtures/spa-compiled` has the case (`enter-theme`). In the workspace the build already gives that base
  no plan, since it reads the sources of this package, so what guards the rule here is the unit tests of
  `extractBase.ts` in `@umber-style/compiler`, not the fixture.
- **Server components.** No code of theirs runs in the browser, so neither place above starts anything on a
  page on which only they use `on('enter')`. The handler's `browserEffect` is the component that a server
  build renders for it (`InViewStarter.ts`), which calls `startInView()`: start, unless the browser has the
  native trigger or the observer runs. It is given by `setServerStarter`, which only `index.server.ts`
  calls, so no other build has the component in its graph; elsewhere the field is undefined.
- **Not with the native trigger, because of React (#404).** The attribute can be set before React has
  hydrated the element, and its development build reports an attribute that it did not render. A production
  build does not compare them: measured with `next start`, the attribute stays and the animation plays once.
  So it is set only where the fallback needs it, and there the warning can still come. Rejected, measured on
  a page of 4,000 elements, a streamed part and one that hydrates late: starting from an effect or when the
  page is idle (the content waits for hydration, and a late part still warns), and playing the paused
  animation with `getAnimations()` and no attribute (an element that is hidden and shown again never appears).
- **Nothing without a DOM that can run it.** With no `document`, `IntersectionObserver` or
  `MutationObserver` (a server, a test DOM) neither place starts anything.
- **When it scans.** On start, at once and again in a microtask; after a handler call, in a microtask
  (the rule is in its sheet by then, and many calls are one scan); when the `MutationObserver` sees a
  `<style>` or a text inside one added; and when a `<link rel=stylesheet>` loads, since it has no rules
  before: one added later, and one that was in the page at the start. Elements added later are matched
  against the known selectors: the node and the ones inside it. A rule added to an adopted sheet makes
  no mutation: it is found by the scan of the handler that wrote it, or by a later scan.
- **Once or repeated, per selector.** `on('enter', ..., { repeat: true })` writes `--umber-enter: repeat`
  in the in-view rule of the fallback (a custom property stays in the CSSOM where an unknown
  `animation-trigger` would be dropped), and the scan reads it. Not repeated: the element is let go
  after its first entry (the attribute stays). Repeated: the attribute is removed when it leaves, and
  its CSS animations are set back to the start (`currentTime = 0`), because an animation that is
  paused again holds its progress, and the next entry would resume instead of play. They are set back
  twice, before the attribute is removed and after: Safari 18.2 ignores it on an animation that is
  finished and then paused, and after only the first one the animation runs on until the pause. A transition on the
  same element has no animation name and is left alone. This is the fallback's behaviour: the native
  trigger plays backwards on exit and the fallback restarts, which `docs` lists as a limit.
- **In view means any part.** The `IntersectionObserver` has the default threshold (0), so an element
  counts as in view while any part of it intersects: the same range as the native `entry 0% exit 100%`.
- **One shared state.** One `IntersectionObserver` and one `MutationObserver` for the page.
  `observeInView(root)` starts them for a document of your own (the type takes a `Document`, not a shadow root), scans, and returns what stops them; a second
  call while running changes nothing, whatever its root. So where `on('enter')` has started the observer
  of `document`, another root needs the running one stopped first. `resetInView()` forgets everything, for tests.
- An empty list of selectors is never matched: `matches('')` throws in a browser. A list the browser
  does not take is caught: nothing is watched for it.

```mermaid
flowchart TD
  made["on('enter'): enterTrigger()"] --> n{"observer running, or native trigger?"}
  n -->|yes| nothing["nothing"]
  n -->|no| d
  rule["a cache writes the rule as text"] --> h{"native trigger, and no observer running?"}
  h -->|yes| nothing
  h -->|"no: start, schedule a scan"| d{"document and both observers exist?"}
  d -->|no| out["nothing starts"]
  d -->|yes| s["start both observers if not running"]
  s --> sc
  sty["style or link added, or a link loaded"] --> sc
  sc["scan the sheets and the adopted sheets: rules ending in [data-umber-in-view]"] --> k["known selectors (+ repeat)"]
  k --> w["observe the elements that match"]
  mut["node added"] --> m{"matches a known selector?"} -->|yes| w
  io["entry"] --> i{"intersecting?"}
  i -->|yes| set["set data-umber-in-view"] --> r{"repeat?"}
  r -->|no| un["unobserve"]
  i -->|no| rem["remove the attribute, rewind its animations"]
```
