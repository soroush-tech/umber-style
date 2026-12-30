# toNativeStyle.ts

## What it does

`toNativeStyle(style, condition?, settings?, state?, interaction?)` turns one style object, written for either
platform, into a flat native style. `collectKeys(style, into?)` reports what a style depends on besides
itself: condition keys, a scheme key, media queries and state keys. `hasMotion(style)` says whether a style has
an animation or transition key (`isMotionKey`) anywhere a part is read, for `styled.ts` to know which
components animate.

`mergeNativePart`, `readPartKey` and `matchesMedia` are its steps that `webOrder.ts` takes too, to split a
style of a `style` prop into its blocks.

## Why it exists

A style may carry things a native style cannot: selectors, at-rules, custom properties, `animation*` and
`transition*` keys, the timeline keys (`viewTimelineName`, `scrollTimelineName`, `timelineScope`,
`timelineTrigger`: dropped, the first three with a warning, the last without one, for `on('enter')` runs on the `native` part of its style), a `web` part, a `native` part, `when()`, `whenScheme()` and `state()` keys, and `@media`
keys. Every
place that makes a native style (a styled component, a sheet entry, `css()`) needs the same answer for them,
so this is the one function that resolves a style. `styled.ts` and `../style/createStyle.ts` call both functions.

## The logic

```mermaid
flowchart TD
  s["style, condition, settings, state, interaction"] --> split["take out web, take native"]
  split --> merge["merge native over the rest"]
  merge --> web{"each key: web-only?"}
  web -->|"yes, and not an animation key with motion"| drop["drop it, warn once in development"]
  web -->|"no"| keep["keep it"]
  web -->|"an animation or transition key, with motion"| keep
  keep --> translateNode["motion.translate: shorthands expanded, values read, at this level"]
  translateNode --> conv
  merge --> order["orderBreakpoints: the width blocks in the order the web writes them"]
  order --> part{"each key, in that order: a nested part that matches?"}
  part -->|"when or whenScheme key and condition matches"| apply["resolve the part, merge over the result"]
  part -->|"media key and the window matches"| apply
  part -->|"state key and its state is true in interaction"| apply
  part -->|"no"| skip["ignore the part"]
  conv["convertValues: strings to numbers"]
  conv --> ems["markEms: a style with a length in em is marked, the text kept"]
  apply --> marked{"resolvesMarked?"}
  marked -->|"yes: no plugin reads it"| def["each marked value at the top level whose handler has no native is removed and reported in development"]
  marked -->|no| conv
  def --> conv
  ems --> warn["warnAboutValues"]
  warn --> names{"the whole style: a list of animation names with 'none' in it?"}
  names -->|"yes"| cut["each 'none' taken out, with its item of every animation list"]
  names -->|"no"| out["native style"]
  cut --> out
```

A `when()`, `whenScheme()`, `state()` or media key starts with `@`, so it is dropped as a web-only key
(without a warning, see `../window/warnStyle.ts`) and is also looked at as a part to apply. Matching parts are
resolved by calling `resolveParts`, the body of `toNativeStyle`, on them with the same condition, window state and interaction, then
merged in the order written, over the plain keys. So a state part inside a condition or media part works,
and the reverse.

## The data

`NativeSettings` is `{ remBase, name?, motion?, resolvesMarked? }` (`name` only feeds the warnings; `motion` is the `Motion` of
the `animated` option, `../types.ts`; `resolvesMarked` is true when no configured plugin has `native`). `StyleKeys` is
`{ isConditional, hasScheme, queries, states, attributes }` (`NO_KEYS` is the one value of a style that has none, which `styled.ts` and `../style/createStyle.ts` share): `queries` holds each media key once and `states` each
state name once, and `attributes` each data attribute that an attribute key (`&[data-on]`) tests, in the order met. An attribute key is a part like a state key: it applies when the prop of that name is on in `interaction.attributes` (`../state/conditions.ts`), and its key is not a mistake to drop. `isConditional` stays for `when()` and `whenScheme()` only; a state key
does not set it. A
`collectKeys` result is `undefined` when the style has none and no `into` was given, so a plain style costs
no object.

## What it guarantees

- `web` is always dropped, and `native` is merged over the rest.
- With `resolvesMarked` a marked value under a key of a level is removed, before the values are converted,
  and reported with `console.error` in development (`warnAboutMarked`, once for each message), unless its own
  handler has `native` (`dir()` and `keep()` of `@umber-style/rtl`): that one is kept, for the binding to resolve for the
  direction (`nativePlugins.ts`). Without `resolvesMarked` (a plugin has `native`) every one is kept for the plugin, which
  picks the side of the direction. The core's `isMarkedValue` tells it.
- Objects and arrays under any other key stay (`shadowOffset`, `transform`).
- With no `condition` a condition part never applies, with no `state` a media part never applies, and with
  no `interaction` a state part never applies (a sheet entry, `css()`).
- The parts that apply are merged after the plain keys, in written order: later wins, as the web writes
  them after the base rule. The media blocks with one lower or upper bound of the width are first put in the
  order the web writes them (`orderBreakpoints` of the core, issue 161), so the widest matching lower-bound
  block wins whatever order the styles named them in.
- The later key wins and a shorthand covers its longhands, as on the web (`../native/shorthands.md`): `native`
  is merged over the plain keys with `assignInOrder`, so a longhand it writes moves after, and a shorthand
  it writes removes, the keys it covers; the keys of one level are settled with `dropCoveredKeys`
  (`{ marginLeft: 8, margin: 0 }` is `{ margin: 0 }`); each part that applies is merged with `assignInOrder`
  too. `flex` is not a shorthand here.
- `collectKeys` looks inside `native` and inside every condition or media part, at any depth.
- A `label` key is dropped without a warning; the other web-only keys warn in development.
- Without `motion` the animation and transition keys are dropped with the warning they always had. With it
  they are kept, and `motion.translate` turns the plain keys of each level into what the animation library
  takes before the parts of that level are merged over them: a shorthand of a level is expanded there, and
  a value that is not valid is dropped there, so the value of a lower level stays, as an earlier rule of
  the web stays when a later one is not valid.
- A list of animation names that `motion.translate` gives keeps a `'none'` at the place of each entry that
  runs nothing. Once every part is merged, `toNativeStyle` takes those out, each with its item of every other
  `animation*` list, a list shorter than the names repeated first, as CSS repeats it; one item left is given
  alone. It waits for the merge because a part may give the names and another their longhands. When no name is
  a rule, the value is `'none'` and the longhands stay.
- `hasMotion` reads the `native` part and the condition, state and media parts, never the `web` part, and
  does not look into a nested value that is not a part (`shadowOffset`).

- A length in `em` stays text in the result, and the result is marked (`../native/em.md`): the font size it is
  relative to is another style's, or the element's above, so `styled.ts` reads it at the end of a render, and
  `createStyle.ts`, which has no element, leaves it out.

## Decisions

- Web-only means: `label`, a key with `&`, a key starting with `:`, `@` or `--`, and keys starting with
  `animation` or `transition`; the last two are kept when `settings.motion` is given (the `animated`
  option). Without it they are dropped, and the warning says that the animated entry is not on and how to
  turn it on (`../window/warnStyle.ts`).
- `'inherit'` under a text key (`TEXT_KEYS` of `textScope.ts`) is dropped from the result, so that the text scope shows;
  `hasTextKey(style)` says whether a style names a text key at any depth of its `native`, condition, state and
  media parts (the `web` part is not read), for `styled.ts` to know which components provide the scope. A part that
  says `'inherit'` over a base value does not undo it (each part is resolved and merged on its own), and `'inherit'` under another key is passed on.
- The style is resolved on each call. Callers choose when to call (once for fixed styles, per render for
  conditional ones); the file does no caching.

## Limits

- The names and the longhands are lined up within the style one call resolves. A later entry of a style list
  (a function style, the `style` prop) that gives only longhands is not cut to match the names of an earlier
  one.
- A key is web-only by its text only: `isWebOnlyKey` has no list of valid native keys, so an unknown plain
  key passes through (`NativeStyleObject` rejects it at compile time only).
