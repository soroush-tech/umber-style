# keyframes.ts

## What it does

`keyframes(steps, options?)` (the steps as an object, or as an array of blocks) registers an animation and returns its name, `<label>-<hash>`, at once. Nothing
is written to a sheet then. The rest of the file lets the cache use the registry: `isKeyframesName`,
`createKeyframesRules` (the `@keyframes` rules of a name, and its name under each condition of the plugins),
`toAnimationValues` (the value of an `animation` declaration under each condition) and `findAnimationNames` (which registered names the
`animation` and `animation-name` declarations of some compiled rules use). `readKeyframesSteps` gives the
steps of a name as they were registered, for a platform that runs an animation from its steps and writes no
rule: the animated entry of the React Native binding (`packages/react-native/src/motion/motionSteps.ts`).

## Why it exists

An animation is a global rule that a class refers to by name. The name has to be known when the style is
written, long before any theme or engine may exist, and the same steps must give the same name on the
server, in the browser and in every engine of the process. So the name is a hash of the steps alone, the
steps go into a registry, and the rule is written only when a class that names the animation is inserted.
`../cache/writeRules.ts` finds the names in the rules it writes and asks for the rule; `../engine/createEngine.ts`, `styleTypes.ts`
and `templateStyle.ts` use the name and types; `index.ts` exports `keyframes` and its types, and `../internal.ts` exports `readKeyframesSteps`.

## The logic

```mermaid
flowchart TD
  entry["keyframes(first, options)"] --> tpl{"first is template strings?"}
  tpl -->|yes| parse["parseKeyframesTemplate, then keyframes again"]
  tpl -->|no| label{"label matches the identifier pattern?"}
  label -->|no| errL["throw TypeError"]
  label -->|yes| themed{"steps is a function?"}
  themed -->|yes| stand["call it with a stand-in theme, hash text starts with 'theme:'"]
  themed -->|no| plain["use the steps"]
  stand --> comp
  plain --> comp["compileSteps with fixed naming context"]
  comp --> name["name = label-hash"]
  name --> reg{"name in registry?"}
  reg -->|no| store["registry.set(name, steps)"]
  reg -->|yes| ret
  store --> ret["return name"]
```

`compileSteps` takes the object form through `normalizeSteps` and an array through `normalizeBlocks`.

The array form is a list of blocks `{ offset, easing?, composition?, ...step }`. `offset` is a number from 0 to 1, written as a percentage (rounded to 12 significant digits, so `0.07` is `7%`). `easing` becomes `animation-timing-function` and `composition` `animation-composition` in the block, after the block's own declarations. Blocks are sorted by offset with a stable sort and never merged: two blocks of one offset are two blocks in the rule, in the order given, as CSS allows. An offset outside 0..1 or not a number, a block that is not an object, an easing that is not a string and a composition that is not `replace`, `add` or `accumulate` throw a `TypeError`; a nested style in a block throws as in a step. The registry keeps the array as given. The array form only adds to the object form, which is unchanged.

For the object form, `normalizeSteps`: each key is split on commas, `from` is 0 and `to` is 100, an
offset must be a percentage from 0% to 100%, steps of one offset are merged with the later winning, and the
result is sorted. A stand-in value is turned into its path, and a nested style in a step throws a
`TypeError`. Later, `createKeyframesRules(name, readTheme, context)` compiles the registered steps again with
the cache's own context, reading the real theme only for a function: `readTheme(name)`, so that the engine
can give the function its theme under the name of the animation (guarded, in development).

A step takes a marked value (`markValue`) as a style does, but not one that composes with the styles under a
class or that runs code in the browser: a step has neither. The handlers of the marked values of a name are kept
beside its steps, in the shared state too (`readKeyframesHandlers`), because without a plugin they are what
writes those values, and their conditions count as those of a plugin do.

The name holds the mark and the values of each of them: `keep(0)` writes the text of `0`, and with one name for
both the steps registered first would stand for the other.

With plugins, or with such a handler, a step cannot hold a rule of a condition (`0%:dir(rtl)` is no selector), so the steps are
compiled once for each condition of the plugins and the handlers (`readPluginConditions`), keeping the declarations of no
condition and those of that one (`CompileContext.condition`). The rule of the name holds those of the default
condition, the first; each other condition whose steps are written otherwise gets a rule of its own, under
`<name>-<hash of the condition>`. `names` maps each condition to the name of the animation there, and is
undefined when the steps are the same under every condition. The cache gives a class's `animation` the name
of each condition through `toAnimationValues` (`../style/declarations.ts`, `readAnimation`), which replaces
each registered name of the value as a whole identifier.

```mermaid
flowchart TD
  rules["createKeyframesRules(name, readTheme, context)"] --> plug{"plugins, or a handler of a marked value in the steps?"}
  plug -->|no| one["one rule: @keyframes name{steps}"]
  plug -->|yes| conds["their conditions, the default first"]
  conds --> base["the steps under the default: the rule of the name"]
  conds --> other["the steps under each other condition"]
  other --> same{"the same text as the default?"}
  same -->|yes| keep["the same name"]
  same -->|no| more["a rule of its own, under name-hash"]
```

```mermaid
flowchart TD
  scan["findAnimationNames(rules)"] --> empty{"registry empty?"}
  empty -->|yes| none["return the empty list"]
  empty -->|no| find["next 'animation' in the rule"]
  find --> found{"found?"}
  found -->|no| nextRule["next rule"]
  found -->|yes| starts{"after '{' or ';', then ':' or '-name:'?"}
  starts -->|no| find
  starts -->|yes| semi{"a ';' follows?"}
  semi -->|yes| toSemi["value ends at the ';'"]
  semi -->|no| toEnd["value ends with the rule"]
  toSemi --> words["keep each registered word, once"]
  toEnd --> words
  words --> find
```

`findAnimationNames(rules)` scans compiled rules for `animation` at the start of a declaration (after `{` or
`;`), takes the value up to the next `;` (or to the end of the rule when no `;` follows), and keeps each word
that is a registered name, once. The next search starts after the end of that value, so the scan always moves
forward and ends.

## The data

The registry is a `Map<name, KeyframesInput>` under the shared name `core.keyframes@1`, so every copy of the
core in the process reads one registry. The naming context is fixed: colour fallbacks on, value repair off,
default scoping, so a name does not change with the options of an engine.

## What it guarantees

- The label of a name is kept verbatim (validated by the identifier pattern, never escaped) and the hash is base 36 (`../text/hash.ts`), which has no `-`, so `name.slice(0, name.lastIndexOf('-'))` is the label (`keeps the label verbatim ...`, tested). Equal steps give the same name, blocks included.
- Equal steps give the same name; `from`/`to`, a comma list and the order of keys are the same steps.
- A function of the theme is named by the tokens it reads, not by their values (it sees a stand-in theme).
- Nothing is read from the registry in `findAnimationNames` while no name is registered.
- `readKeyframesSteps` returns the very object (or function) that was registered first under a name, never a
  copy, and undefined for a name that `keyframes` did not return.
- Matching is by whole identifier, in nested selectors and at-rules too.

## Decisions

- The hash is of the steps alone, so it does not depend on the theme, the prefix or token options.
- A themed function is hashed with a `theme:` prefix, so it cannot collide with equal literal steps.
- The registry is kept for the process: an engine made later knows names made before it.

## Limits

- A step holds declarations only; a selector or at-rule in it throws.
- The object form cannot hold two blocks of one offset (it merges them); the array form can. The offset of a block is a number: `'50%'` and `from` are not accepted there.
- `findAnimationNames` is written for compiled rules, whose declarations each end with `;`. For text with
  a value that has no closing `;`, the value runs to the end of the rule, so the words after it (a `}`, a
  later selector) are read as part of it: a registered name there is found, which is the one place such
  text could differ from the compiled form. Before the guard, such a value sent the search back to the start
  of the rule and the call never returned (`ends a value with no closing ; at the end of the rule, and
  returns`).
