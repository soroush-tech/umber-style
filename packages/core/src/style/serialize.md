# serialize.ts

## What it does

The last stage of the serializer: `compileRules` and `compileStyleRules` take a selector and a style and
return an array of rule strings. It walks the keys of the style, hands each declaration to `declarations.ts`
and each nested object to the rule that its key stands for: a `@theme` or `@scheme` condition (a `@scope`
rule; a name condition `@theme name:<name>` too), a `@state` key (the rule of its selector), an at-rule (its rules wrapped in the key), or a selector
inside the parent (`selectors.ts`).

## Why it exists

Every other part of the engine ends in text that goes into a style sheet: a component's class, a sheet
entry, global rules, keyframes. One serializer makes the text the same everywhere, so that equal styles get
equal text and so equal class names. It is split by stage: merging (`mergeStyles.ts`), selectors
(`selectors.ts`), the repair of a value (`repairValue.ts`), the declarations of a property
(`declarations.ts`) and this file, the walk that puts them together. Importers: `cache` (class rules and
entries), the engine (`joinLabels`), `../engine/css.ts`, `../sheet/globalStyles.ts`, `../sheet/keyframes.ts`, `../cache/findInvalidValues.ts`,
`../sheet/sheetEntry.ts` and `../sheet/templateStyle.ts` (the `StyleObject` type and `mergeStyles`), and `../server/umberCache.ts` (a
type).

An at-rule key is written with the spaces at its ends trimmed. The key is the one place a style names a block, so
two blocks of one query (`'@media (x)'` and `'@media (x) '`) can sit in one object without one replacing the
other, and the engine writes the same query for both.

## The logic

```mermaid
flowchart TD
  start["compileStyle(selector, style, context)"] --> order["orderBreakpoints: the width blocks in the order the widest wins"]
  order --> each["for each key of style"]
  each --> skip{"label, null, undefined or false?"}
  skip -->|yes| each
  skip -->|no| obj{"value is a nested style object?"}
  obj -->|yes| cond{"key is @theme or @scheme?"}
  cond -->|yes| scoped["compileCondition: @scope rule; scheme adds a guarded media rule; name and scheme read the theme set of the page"]
  cond -->|no| state{"readState: a known @state key?"}
  state -->|yes| swap["the key is STATE_SELECTORS of the state, e.g. '&:active'"]
  state -->|no| at{"key starts with @?"}
  swap --> sel
  at -->|yes| wrap["rules of the value, each wrapped in key.trim(){...}"]
  at -->|no| sel["resolveSelector (selectors.ts): & is the parent, ':' is the parent itself, else a descendant"]
  obj -->|no| decl["toDeclarations(key, value) (declarations.ts)"]
  decl --> out["own rule: selector{declarations}, then the conditional rules, then the nested rules"]
  decl --> condq{"plugins put declarations under conditions?"}
  condq -->|yes| condr["toConditionalRules: selector with the condition (conditionSelector) for each; then the fallback at-rule of a plugin around selector{its default condition}"]
  condr --> out
  scoped --> out
  wrap --> out
  sel --> out
```

A state key (`state.ts`) is read before the at-rule test: its selector takes the place of the key, and the
rest is the path of a selector key, so `@state pressed` and `&:active` give the same rules, and so the same
class name. A `@state` key with another name is an at-rule, as before.

### The conditions of a page with a theme set

`compileCondition` reads `context.scoping.themeSet`. With none, a theme or scheme condition writes what it
always wrote, byte for byte, and a name condition is the scope `@scope ([data-theme="<name>"]) to ([data-theme])`.
With a set:

- A name condition adds the rule of "no attribute above" (`:where(:not([attr],[attr] *))` after the selector)
  when the name is what the page shows then: the default name, or for `'system'` the light choice under
  `@media not (prefers-color-scheme: dark)` and the dark choice under `@media (prefers-color-scheme: dark)`,
  as the theme CSS shows them.
- A scheme condition writes, besides the rule that starts at the scheme marker class, one that starts at every
  name whose scheme it is (`@scope ([attr="a"],[attr="b"]) to (markers,[attr])`); the marker rule stops at
  `[attr]` too, so the nearer of a class and an attribute decides. Its media rule follows the system
  preference only for `'system'` and only where no marker and no attribute is above (the guard has both).
  For a default that is a name it writes no media rule: the page with no attribute shows the scheme of
  that name, written as a rule with the guard and no media.
- Where an element can be marked `system` (`themeSet.follow`), a name or scheme condition also writes its
  scope from `[attr="system"]` inside the media query of the preference that shows that name or scheme
  (`compileMarked`).

## The data

`CompileContext` (`declarations.ts`) has `hasColorFallbacks`, `hasValueRepair`, `scoping`, and the optional
`readValue`, `report`, `repairMemo`, `hasVendorPrefixes`, `plugins`, `condition` and `readAnimation`. With
no `condition`, a rule has a `ConditionalDeclarations` (`plugins.ts`) for its conditional declarations, made
for that rule alone, whose maps are made by the first such declaration; the rules of a nested key, a state or an at-rule have their own.

## What it guarantees

- A state key gives exactly the rules of its selector key, in the place it is written (`state.test.ts`).
- Output is deterministic: key order is the order of the object, except that the width blocks (`breakpointOrder.ts`) are written ascending (lower bounds) or descending (upper bounds) within the places they hold, so the widest match wins whatever order the styles named them in. Equal objects give equal text.
- Nothing is written for a rule with no declarations: the own rule is omitted and an empty condition gives
  no rule.
- No browser global is touched.
- With no plugins, or plugins and handlers that put nothing under a condition, the rules are those of a style
  with no plugin: the own rule, then the nested rules. A handler of a marked value (`markedValue.ts`) that
  wrote under a condition, or into the steps of an animation that the rule names, is treated as a plugin for the fallback (one text is written once): its `fallback` follows the rules of its
  conditions, once. The map of the conditions of a rule is made for every rule that is not a step of an
  animation, plugins or not, because a handler may need it. Otherwise the rules of the conditions come right after the
  own rule, in the order their first declaration came, and the fallback of each plugin after them: an
  at-rule (`@media`) around them wraps each one, as it wraps the own rule.

## Decisions

- `compileRules` writes no vendor prefixes and does no unit repair beyond the flag; `compileStyleRules`
  takes the whole `context`.
- A state key is translated here, at the one place a nested key is read, rather than in `state()`: a style
  holds the same key on every platform, and only the web writes it as a selector. `mergeStyles` does not
  translate it, so a style with both `@state pressed` and `&:active` keeps two keys and writes two rules for
  the same selector, the later one winning in the cascade.
- Written for speed, with the same output (issue 10): a style's keys are read with `Object.keys` and
  each value by its key, not as `Object.entries` pairs. Together with the changes of `mergeStyles.ts` and
  `selectors.ts` they took a hit of a small style from 1.28 to 0.93 us, of the large one from 13.3 to
  7.7 us, and a new small style from 3.1 to 1.8 us (host, one process).

## Limits

- Selector splitting counts only `()` and `[]` (`selectors.md`).
