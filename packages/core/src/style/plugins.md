# plugins.ts

## What it does

The hook of plugins. `CachePlugin` is what `configure({ plugins })` takes: a `name`, a `declaration(property,
value, selector)` that answers for each declaration a cache writes, and, for a plugin that writes declarations under
conditions of the rule's selector, its `conditions` (the default first) and a `fallback` at-rule. Four optional
members are about the cache or a component and not about a declaration: `createSheet(page, options)` gives the cache
its sheet, `connect(cache)` is told of the finished cache, `takeServerRules(rules, sheet)` is given the rules of
components that a server sent, and `findBase(request)` gives the base class of a component. The last two are
experimental until 1.0. This file only declares the four; `../cache/cache.ts`, `../cache/adoptPage.ts` and
`../engine/engineStyler.ts` call them.
`applyPlugins` runs the plugins over one declaration and writes what they return: plain text for the rule,
or text under a condition into the `ConditionalDeclarations` of the rule. `readPluginConditions` lists the
conditions of the plugins once each.

One more member is about neither: `takeThemeChoice(storageKey, name)` is told of the choice of each theme switch
in a browser (`../theme/themeSwitch.ts` calls it through `../theme/choiceListeners.ts`). It is optional, asked of
the plugins of `configure` only, and writes no CSS; a plugin that has only it gives a `declaration` that returns
undefined.

## Why it exists

The serializer turns a style object into declarations, each a property and a value, and joins them into
text. A plugin has to stand between the two: after the declarations are known and before they are text,
so that it reads pairs and not CSS. It is generic: the plugin of right to left (`@umber-style/rtl`) is the
first, and it needs more than a replacement, because it writes both directions of a declaration in one
class, each under a `:dir()` of the rule's selector.

A tool needs the others: to say where the rules of the cache go in a page, to hold the cache itself, to have what a
server wrote in a sheet of its own, and to name a base class that it knows already. The logic of such a tool is in
its plugin, and the core has only the place where it is asked, so an app without the plugin pays one check for an
engine and one for a cache.

## The data

- A declaration a plugin returns is `[property, value]`, or `[property, value, condition]` with a condition
  of the rule's selector (`:dir(rtl)`). It returns one, a list of them (an empty list writes nothing), or
  undefined to keep the declaration.
- The value given to a plugin is the text of the declaration (`4px`), or a marked value
  (`markedValue.ts`) with each of its values as text. A marked value that no plugin answers is given to its
  own `handler`, a `CachePlugin` of its own (`target.handler`): what it returns is written as a plugin's answer
  would be, under the conditions it names, and its `fallback` is written like a plugin's. A marked value that
  nobody answers writes nothing, and `unread` of the target (set only with the development checks) is told its
  property and mark.
- The third argument is the selector of the rule the declaration is written in, whole: `.c`, `[dir="rtl"] .c`,
  `.c:hover`, `html,body`, the offset of a step of an animation (`50%`), at any nesting. A class is compiled twice,
  once with `&` for its name and once with its own selector, so a plugin is given both. It is the rule's, not the
  condition's: the `:dir(rtl)` that a plugin adds is not part of it.
- `PluginTarget` says where the result goes, and the `selector` it gives each plugin: `conditional`, a map from a condition to the declarations
  written under it, in the order they came; or, with `condition` set (the steps of an animation), only the
  declarations of no condition and of that one, as plain text.
- `PluginSheetOptions` is what `createSheet` is told: the `prefix`, the `nonce` given to the cache (not the one of
  the page) and `onReject`, the warning of a rejected rule that the cache's own sheet gives, undefined without the
  development checks.
- `PluginServerRule` is a rule of the `components` layer in a style element of a server: its text as it was sent, and
  every class of the prefix that the text names (`.u-card:hover .u-note` is a rule of the note that names the card).
- `PluginBaseRequest` is what `findBase` is asked with, all of it facts of the engine: the `options` object of the
  component, the `cache`, the `styles` in order, the `view` (undefined when no style is a function), and three
  functions that work only when they are called: `readBaseRefs`, `makeBase` and `makeInherited`.
- `PluginBase` is the answer: `baseClass`, `leading` (the classes in front of the props class, the base last) and
  `propsFrom`, the index in `styles` where the props class starts.

`ConditionalDeclarations` is made for every rule that may hold such a declaration, and most hold none, so it
makes its maps (the text of each condition, and the families each holds) by the first one: `declarations` is
undefined until then, and `repeat` has nothing to do (#296).

## The logic

```mermaid
flowchart TD
  given["applyPlugins(property, value, condition, target, index)"] --> last{"no plugin left?"}
  last -->|yes| write["writeDeclaration"]
  last -->|no| ask["plugins[index].declaration(property, value, selector)"]
  ask --> answer{"what it returns"}
  answer -->|undefined| next["the same pair to the next plugin"]
  answer -->|"a pair, or a list of pairs"| each["each pair to the next plugin, its condition added after the one it has"]
  next --> last
  each --> last
  write --> marked{"a marked value?"}
  marked -->|"yes, with a handler"| handler["the handler answers it as the last plugin; its pairs are written"]
  marked -->|"yes, none"| none["nothing; the development report of an unread value"]
  marked -->|no| cond{"a condition?"}
  cond -->|no| plain["property:value; in the rule"]
  cond -->|yes| mode{"target.condition set?"}
  mode -->|yes| keep{"the same condition?"}
  keep -->|yes| plain
  keep -->|no| none
  mode -->|no| group["added to conditional, under its condition"]
  plain --> held{"does a condition hold its family already?"}
  held -->|yes| again["written under that condition too, after what it holds"]
```

The members about the cache, once for each cache made with the plugins (`createPluginCache`):

```mermaid
flowchart TD
  made["createPluginCache(options, plugins)"] --> own{"a sheet in the options, or no page?"}
  own -->|yes| asBefore["that sheet, or one in memory: no plugin is asked"]
  own -->|no| askSheet["createSheet(page, { prefix, nonce, onReject }) of each plugin, in order"]
  askSheet --> given{"a sheet returned?"}
  given -->|"yes, the first"| taken["the sheet of the cache"]
  given -->|"no, by none"| head["the cache's own sheet, in the head of the page"]
  asBefore --> scan["the page is read: takeServerRules(rules, sheet) of each plugin, for each element of a server"]
  taken --> scan
  head --> scan
  scan --> built["the cache is complete"]
  built --> told["connect(cache) of each plugin, in order"]
  told -.->|"an element arrives later"| again["takeServerRules again, for that element"]
```

And once for each component and theme view, in an engine whose plugins have `findBase` (`createStylerFactory`):

```mermaid
flowchart TD
  need["a render needs the base class for a view"] --> checks{"development checks on?"}
  checks -->|yes| own["the engine makes it"]
  checks -->|no| ask["findBase(request) of each plugin, in order"]
  ask --> answer{"an answer?"}
  answer -->|"yes, the first"| used["its classes, and the props styles from propsFrom on"]
  answer -->|"no, by none"| own
```

## What it guarantees

- Each plugin is given what the one before it returned, so plugins compose as two calls would.
- A declaration with no condition is written in the rule where it was; one under a condition goes to the
  rule of that condition, which the serializer writes after the rule (`serialize.ts`).
- A later declaration wins over an earlier one that it overlaps, as with no plugin (#285, 2026-12-22). The
  rule of a condition comes after the rule and is at least as strong, so a declaration with no condition
  that follows one of its family under a condition is written in the rule and under that condition too
  (`ConditionalDeclarations.repeat`), and so is in the fallback. The family of a property is the first word
  of its name without a vendor prefix (`margin` of `margin-top`), with the words of `FAMILIES` taken together
  (`top`, `right`, `bottom`, `left` with `inset`; `line` with `font`); a custom property is its own, and
  `all` is of every family. It is wider than the real overlaps (`text-align` and `text-shadow`): a
  declaration written twice with one value changes nothing but the size.
- `createSheet` and `connect` change neither the stamp nor a class name: a cache whose plugins have neither is made
  as it was before they existed (`../cache/cache.pluginSheet.test.ts`).
- `takeServerRules` and `findBase` change neither the stamp nor what the cache writes by themselves
  (`../cache/cache.serverRules.test.ts`, `../engine/createEngine.findBase.test.ts`).
- With no plugin this file is reached only by a marked value that has a handler: every other declaration is
  written as it always was.

## Decisions

- A condition is text that the serializer adds to each part of the selector (`selectors.ts`,
  `conditionSelector`): generic, and enough for `:dir()`, `:hover` and the like.
- The fallback is the plugin's, not the declaration's: one at-rule for the default condition of all the
  declarations of a rule.
- `findBase` is asked in every cache that the engine works over, also one that a provider gives, and gets the cache in
  the request: the plugin knows the caches it was connected to, and passes for the others.
- `takeServerRules` gets the sheet and not the cache: at the start it runs before the cache is complete. Only the
  `components` layer is given, as the place of a rule among other sheets decides something in that layer alone:
  those of themes and of global rules are below it, and that of overrides is above it. Without layers no rule is given.
- Rejected: a plugin over the text of a rule. A pair is what a plugin needs, and the serializer has it.

## Limits

- `connect` is called for a cache that is made with the plugin, never for a view of one (`withStyleOptions`,
  `withPlugins`) nor for a cache given to the engine (its `cache` option, a `CacheProvider`): that cache was made
  without the plugin, and its sheet is its own. So `createSheet` is not asked for it either, and `takeServerRules` is
  not called.
- An answer of `findBase` is not checked: a class that has no rule leaves the element without its base.
- The development check of the page reads the style elements of the prefix only (`../dev/findMissingStyles.ts`).
  A sheet that owns none (a sheet in memory in a page, one that writes elsewhere) gets a warning for each of its
  classes on the page: `class-without-rule`, which is false. A sheet of `createDomSheet` does not.
- A sheet that marks a style element of its own with `data-style="<prefix>"` and does not come from
  `createDomSheet` is read by the page watch as one a server sent (`../cache/adoptPage.ts`): a root rule in it is
  deleted. Use `createDomSheet`, or leave the mark out.
- The selector a plugin is given is the one the serializer has: a nested key is already joined to its parents,
  but a plugin is not told the at-rules around the rule.
- A condition that no plugin lists in `conditions` is written as a rule of its own in a class, and left out
  of the steps of an animation.
- The order is kept inside one rule. A plugin that returns a declaration under a condition and then one with
  no condition of the same family gets the second under that condition too.
