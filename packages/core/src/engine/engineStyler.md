# engineStyler.ts

## What it does

`createStylerFactory(context, plugins)` gives the `createStyler` of an engine. `createStyler(options, styles,
inherited)` makes, for one styled component, its label (`name-slot`, or the given `label`), the style list
(inherited without its label, own label, styles), and the two functions a render uses:
`getClassName(props, extra, theme)` and `getHeldClass(props, extra, theme)`.

## Why it exists

The logic that every web `styled` shares: how a list of styles, some of them functions of the props and the
theme, becomes classes. It is one concern, with its own state for each component (the plan, the argument),
apart from the theme and the sheets.

## The logic

```mermaid
flowchart TD
  gc["styler.getClassName(props, extra, theme)"] --> extras{"anything comes in from outside?"}
  extras -->|"yes, and no layers"| merged["cache.css of all resolved styles and extras: one class"]
  extras -->|otherwise| plan["getPlan: base class and props styles for this theme view"]
  plan --> asked{"a plugin gives the base class?"}
  asked -->|"yes: no base is made"| own
  asked -->|no| split{"base split on and the list has a function?"}
  split -->|no| fixed["fixed plan: list is the base, or the props part"]
  split -->|yes| lead["splitLeading: run of plain styles and functions that read only theme"]
  lead --> own["own classes: base class, then cssWith({ after: base }) of the props styles"]
  own -.->|"input memo on"| im["recall(props, view): the same input gives the kept classes and no function runs; a miss records which props the functions read"]
  fixed --> own
  own --> over{"extras?"}
  over -->|yes| ov["cssWith in the overrides layer, labelled with its own label, carries: the own classes"]
  over -->|no| outc["own"]
  ov --> outc2["own + overrides"]
```

`createStyler` first rejects a handle of a sheet made from a function of the theme among the styles of the
component (`rejectThemedEntries`, a `TypeError` that starts with `styled()`): the styles of a component have
no theme to resolve it with. The functions of an element in a render get one argument, the props with the
guarded theme view (`createStyleArgument`), made by `resolveAll` when it meets the first function and never
kept; the render that plans the base for a view makes one more, behind the tracking of `splitLeading`. With
the development checks the argument is frozen, each call goes through `callCheckedStyle` (a write into the
argument throws, naming the component), and each result is checked (`checkStyleResult`, `engineChecks.md`).
Without them a function is called with the argument as it is, which is all the work there is.

## Composing values

The props styles and what comes from outside are classes of their own, over the classes under them. The styler
names those in `ClassOptions.carries`, for the class maker to carry from (`../cache/carryStyles.md`): the base
class for the props class, the own classes (base and props) for the override class, in `getClassName` and
`getHeldClass`, with the input memo and without. A base class that a plugin gave is composed like one the engine
made. Without layers the extras are merged with all of the styles into one class, and nothing is carried.

## A base class from a plugin

A plugin with `findBase` (`../style/plugins.md`) may give the base class. `getFixed` and `getPlan` ask first, once for
the component or once for each view, and make a plan only when every plugin passes. The answer names the base class,
the classes in front of the props class and where the props styles start; `findPlan` turns it into a `Plan`, whose
props styles are listed as those of the engine's own (`listPropsStyles`). What a render does after that is the same
code either way, so the props class, the override class and the memo do not know where the base came from.

- Whether a plugin has the member is looked up once for the engine (`isBaseAsked`), in the plugins of its family: so
  also for an engine over a cache that it was given, or over that of a provider. Without one, `findPlan` is undefined
  and a component makes nothing for it.
- With the development checks no plugin is asked, as the checks read every style. Without the base split
  (`hasBaseClass`), a list with a function never asks.
- The request is made when the plugins are asked, with functions for what costs something: `makeBase` and
  `makeInherited` make the classes as the engine does, and `readBaseRefs` compares the view with the base one
  (`isSameView`), which is the same for every view whose values differ only in tokens that are variables.
- The engine believes the answer. It does not look whether the classes are registered or have rules: that is the
  plugin's part.

## The input memo

With the engine option `hasInputMemo: true` or the component's `inputMemo` (the component's wins) and a function in the
list, the props part of `getOwn` goes through a memo of the core (`../style/inputMemo.ts`, one for each
styler). The input is the props the functions read, by value, and the theme view, by identity; the kept result
is `{ className, second }`, the classes of the render and the props class among them. A hit returns `className`
and runs nothing: no argument, no function, no merge, no compile, no name. A miss runs `resolveAll` with the
recording `watch` around the argument and `cache.cssWith` as before, and keeps the result. A kept class that
`cache.registered` no longer has (a held class that was released) is made again. What a styler keeps
is the props part only: the base is the plan's, and what comes in from outside (`extra`) is made after, as before.
With the development checks (`isChecked`) the memo never answers: `getOwn` runs every time and the memo warns once
for the component, through the engine's warner, when what the functions gave differs from what it kept for the
same input, with the label of the component (when it has one) and the names of the props that call read. With the memo off (the default: the engine's `hasInputMemo` is false unless given, and `inputMemo: false` turns it off for one component), `getOwn` is the code it was, with no memo made and nothing allocated for it (the two paths are two functions, picked once for the component: one function holding both made V8 allocate the context of the memo's closure on every call, about 70 bytes a component a render, #277), and the purity check does not run (it belongs to the memo). It is opt-in because a function that reads all its props (a spread, `Object.keys`, `for...in`) is never kept, and the tracking then costs a little (#254).

`getHeldClass` is `getClassName` for an element that can count the classes it uses: when what comes in has a
plain style object (`isPlainStyle`), the override class (without layers, the one merged class) is made with
`Cache.cssHeld`, and `hold` counts the element.

## The data

- `Plan`: `{ baseClass, leading, propsStyles }`, one per theme view (`WeakMap`).
- `labelStyles` (`../sheet/styleList.ts`): a shared `WeakSet` (`core.label-styles@1`) of the `{ label }` objects a
  styler puts in its list (`createStyleList`, which a stand-in with no engine uses for its `_styles` too), so
  a wrapper finds the labels of the components it wraps, also from another copy of the core.

## What it guarantees

- The style functions of an element get the same object in a render; another element, or another render,
  gets another (`createEngine.argument.test.ts`).
- A handle (`sheet.card` of a sheet made from a function of the theme) among the styles given to
  `createStyler` throws a `TypeError` when the styler is made, at the `styled()` call.
- With the checks off the argument is not frozen: a change to it is seen by the later functions of the same
  element in that render.

## Decisions

- A class is named for the last label of a chain alone (0.11.1, #133): `styled(Base, { name: 'Flat' })` is
  `flat-root-<hash>`, where it was `base-root-flat-root-<hash>`, and an extension with no label has none
  (`<hash>`). The list that a component keeps (`_styles`) holds its own label only (`createStyleList` drops the
  wrapped component's), so every class made from it, the base, the props class and the override class, carries
  that one. The hash is the one of the rules, so it and the merged declarations, in order, are unchanged.
  The class of a wrapped component without functions is still put in front of the base (`createBase`, from
  `inherited` itself) when it is not the same class, so that `${Inner}` as a selector still matches. The
  cost is one more rule of the same declarations for a wrapper whose label differs from the wrapped one's.
  A static component over a static one has one class of its own, as before, so a wrapper that adds nothing
  and has no label no longer carries the class that `${Inner}` selects.

- A component's list is split by position into a base class (plain objects and functions that read only the
  theme, made once per view) and a props class (made for each render, written after the base). Reading is
  tracked by a proxy over the props (`callTracked` in `../sheet/styleBase.ts`). With no layers there is no order
  between classes, so anything that comes in is merged into one class.
- A view is planned once with the props of the first call; a function that read no prop then takes the same
  path for every later call with that view.
- One argument for the style functions of an element in a render, not a copy for each function (0.7.0): on a
  design system's every-component page each function had made its own copy in each render. It is made inside
  the render and never kept, so two renders, and two requests, never share it. The checks freeze it rather
  than wrap it, so production does nothing more than make it.

## Limits

- With the input memo on, a style function must depend on its props and the theme alone (`docs/writing-styles.md`).
- A wrapped component with function styles has no single class, so it cannot be a selector (`css.ts`).

## Live values

A render's `getClassName` and `getHeldClass` run inside `readAsAttached` (`../theme/liveValue.ts`). The
classes they make hold the styles of a styled component, and the binding attaches the component's element to the
live values those styles read (`../theme/liveClass.ts`): so the styles the cache registers during the call do
not make a value rooted (the rule on `:root` stays as it was, and the variable is written on the element). A
style given to the cache outside a styler (`css()`, `apply`, a sheet entry used on its own) is registered
outside that stretch and roots every value it reads. The stretch ends when the call returns or throws.
