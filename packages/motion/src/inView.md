# inView.ts

## What it does

The observer behind the fallback of `on('enter')`: it sets `data-umber-in-view` on an element when it
enters the viewport, which is what starts the paused animation of the fallback (`trigger.ts`).

## The model

- **The stylesheet is the source of truth, not the handler.** The fallback rule exists exactly in the
  browsers that need it: `@supports not (timeline-trigger: --x view()) { .m-abc[data-umber-in-view] {...} }`.
  There the block applies and its rules are in the CSSOM. The runtime scans `document.styleSheets`
  (into every grouping rule: `@supports`, `@media`, `@layer`), takes each style rule whose selector, in
  each part of a comma list, ends with `[data-umber-in-view]`, and strips the suffix: what is left is the
  selector of the elements to watch. It skips a sheet whose `cssRules` throws (another origin). In a
  browser with the native trigger the block is ignored, nothing is found and nothing is observed, which
  is right: the native trigger plays it.
- **Why not the selector the handler is given.** The core calls the handler with `&` and, at insertion,
  with the real selector. On a page whose CSS came from the server the browser's cache already holds the
  rule, so only the `&` call happens: registering it would watch `:scope` and never the real class. The
  sheets have the real class on every page, server-rendered or not.
- **It starts itself.** `enterTrigger()` makes the value of `animation-trigger` a marked value with a
  handler, as `dir()` does. The handler writes the declaration and, in a browser (`document` exists),
  starts the runtime and asks for a scan. It ignores the selector. On the server nothing starts.
- **When it scans.** On start; after a handler call, in a microtask (the rule is in its sheet by then,
  and many calls are one scan); and when the `MutationObserver` sees a `<style>` or a text inside one
  added (a `<link rel=stylesheet>` scans again on its `load`, since it has no rules before). Elements
  added later are matched against the known selectors: the node and the ones inside it.
- **Once or repeated, per selector.** `on('enter', ..., { repeat: true })` writes `--umber-enter: repeat`
  in the in-view rule of the fallback (a custom property stays in the CSSOM where an unknown
  `animation-trigger` would be dropped), and the scan reads it. Not repeated: the element is let go
  after its first entry (the attribute stays). Repeated: the attribute is removed when it leaves, and
  its CSS animations are set back to the start (`currentTime = 0`), because an animation that is
  paused again holds its progress, and the next entry would resume instead of play. A transition on the
  same element has no animation name and is left alone. This is the fallback's behaviour: the native
  trigger plays backwards on exit and the fallback restarts, which `docs` lists as a limit.
- **In view means any part.** The `IntersectionObserver` has the default threshold (0), so an element
  counts as in view while any part of it intersects: the same range as the native `entry 0% exit 100%`.
- **One shared state.** One `IntersectionObserver` and one `MutationObserver` for the page.
  `observeInView(root)` starts them for a root of your own, scans, and returns what stops them; a second
  call while running changes nothing. `resetInView()` forgets everything, for tests.
- An empty list of selectors is never matched: `matches('')` throws in a browser. A list the browser
  does not take is caught: nothing is watched for it.

```mermaid
flowchart TD
  rule["engine writes the rule (or the page came with it)"] --> h["handler: start the runtime, schedule a scan"]
  h --> d{"document exists?"}
  d -->|no, server| out["declaration only"]
  d -->|yes| s["start both observers if not running"]
  s --> sc
  sty["style or link added"] --> sc
  sc["scan document.styleSheets: rules ending in [data-umber-in-view]"] --> k["known selectors (+ repeat)"]
  k --> w["observe the elements that match"]
  mut["node added"] --> m{"matches a known selector?"} -->|yes| w
  io["entry"] --> i{"intersecting?"}
  i -->|yes| set["set data-umber-in-view"] --> r{"repeat?"}
  r -->|no| un["unobserve"]
  i -->|no| rem["remove the attribute, rewind its animations"]
```
