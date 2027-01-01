# declarations.ts

## What it does

The declarations stage of the serializer. `toDeclarations(key, value, style, selector, context)` is the text
of one property of a style: one declaration for a value, one for each item of a fallback list, the fallback
and then the mix for an `alpha()` result, and, with `hasVendorPrefixes`, the prefixed forms before the
standard one (`PREFIXED_FORMS`). `toValue` is the text of one value: a number is a time in `ms` (0 too: a
time needs its unit), or a length in `px` unless it is 0 or the property takes a plain number (`UNITLESS`);
a string goes through `repairValue` when value repair is on. With plugins (`CompileContext.plugins`, the
default style's `configure({ plugins })`), each declaration goes through them once its property and its
value are text (`plugins.ts`); a declaration they put under a condition goes to the `conditional` map of
the rule; a marked value (`markedValue.ts`) has each of its values written as text and is given to them, and to its own handler when none of them reads it; and
an `animation` that names an animation with another name under a condition is written once for each
condition (`readAnimation`). It also declares `CompileContext`, the options the serializer reads, and
`REPAIR_MEMO_LIMIT`.

## Why it exists

The rules of writing a value are many (units, time, lists, color fallbacks, prefixes) and they must be in
one place so that equal styles get equal text and so equal class names.

## The logic

```mermaid
flowchart TD
  decl["toDeclarations(key, value, style, selector, context)"] --> list{"array value?"}
  list -->|yes| items["toListDeclarations: one declaration per item; functions left out"]
  list -->|no| fn{"a function?"}
  fn -->|yes| none["nothing: a function is never CSS"]
  fn -->|no| item["toItemDeclarations"]
  item --> live{"a live value?"}
  live -->|yes| ref["its reference, as the text of a template makes it; then as any string"]
  live -->|no| alpha{"alpha() result?"}
  alpha -->|yes| fb["the fallback first (not in a custom property), then the mix"]
  alpha -->|no| val["toValue: a number gets px or ms; a string may be repaired"]
  val --> str{"a string with var(), value repair on, not a custom property?"}
  str -->|no| asis["the value as it is"]
  str -->|yes| told{"a report to give, or no memo?"}
  told -->|yes| mend["repairValue with the report"]
  told -->|no| memo{"in the memo?"}
  memo -->|yes| said["the text of the memo"]
  memo -->|no| mend2["repairValue, then remembered (emptied at 10,000)"]
  items --> pre
  fb --> pre
  val --> pre{"hasVendorPrefixes and the property in PREFIXED_FORMS?"}
  pre -->|yes| pf["prefixed forms first, unless the author wrote them"]
  pre -->|no| out["the declarations"]
  pf --> out
  item --> marked{"a marked value?"}
  marked -->|yes| mv["each value as text (a live value its reference, with no unit added), given to the plugins, then to its handler; nothing when none reads it, and with the development checks that is reported"]
  item --> anim{"readAnimation, and animation or animation-name?"}
  anim -->|"another name under a condition"| per["one declaration for each condition, through the plugins"]
  val --> one["toDeclaration"]
  one --> plug{"plugins in the context?"}
  plug -->|no| text["property:value;"]
  plug -->|yes| apply["applyPlugins (plugins.ts): in the rule, or under a condition in conditional"]
```

## The data

`CompileContext` has `hasColorFallbacks`, `hasValueRepair`, `scoping`, and the optional `readValue`, `report`,
`repairMemo`, `hasVendorPrefixes`, `plugins`, `condition` (the one condition whose declarations a step of an
animation keeps) and `readAnimation` (the value of an `animation` for each condition, from the cache). When nothing is told (`report` is none) and the context has a
`repairMemo`, a value is repaired once: the text it gave is kept by the value, and a compile that only names
a class already written (the compile of the class's name) takes it. The memo is the cache's and holds up to
`REPAIR_MEMO_LIMIT` values, emptied when it is full. With a `report` the memo is not read or written, so
every report is still given. The text of a report (`owner`) is made only when a report is told.

## What it guarantees

- A custom property value is never repaired and never gets an alpha fallback (it would always win there).
- A function value is never written as CSS; it is left out.
- A prefixed form is written before the standard declaration in the same rule, and not at all when the
  author declared that form under either spelling (`vendorPrefixes.test.ts`). With plugins the prefixed
  forms are given to them before the standard one, so their conditional declarations keep that order too.
- With no plugins in the context, each declaration is `property:value;`, the text it always was, and a
  marked value is written by its handler, or not at all when it has none. With the development checks
  `reportUnread` is told of a marked value that no plugin and no handler wrote
  (`createUnreadReporter`, `../dev/devChecks.ts`): `console.error`, once for each property of each rule.
- Every declaration this file writes goes through the plugins: a value, each item of a list, the fallback
  and the mix of `alpha()`, and each prefixed form, of a property or of a value.

## Decisions

- The memo of repaired values depends on one fact: what a value is repaired to is a function of the value and
  of the declared values of the tokens (`readValue`), nothing else (the report is a side effect only). So
  the cache empties it in `registerValues`, the one place the declared values change. A memo that was kept
  through a change would give the repair of the old values (`../engine/createEngine.repair.test.ts`: "repairs a value
  again after the declared values change"). It is not used with a report because the report is the point of
  the repair then; the output is the same either way. Measured on a patched copy of 0.6.0 with the design
  system's every-component page (warm render, repair on): 0.44 to 0.47 ms and 700 KB less a render.
- The property name cache `propertyNames` is module state that only grows.

## Limits

- The property name cache `propertyNames` is never emptied.
