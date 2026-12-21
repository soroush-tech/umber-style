# styleMemo.ts

## What it does

`createFunctionStyles(watch, options)` is what a component makes of its function styles when it is made: `run(argument)` calls
each of them (checked in development, moved here from `styled.ts`, which is at its size limit) and `memo` is the input memo. In
development it also tells `watch` (`createStyleWatch()`, one for each `createStyled`) the name and the styles of the component,
which warns once when the same component is made three times within a second (`packages/core/src/dev/repeatedStyled.md`, #266).

`createStyleMemo(isEnabled, isChecked, name)` makes the input memo of one React Native styled component's
function styles, or `undefined` when it is off for the component. It is `createInputMemo` of the core
(`packages/core/src/style/inputMemo.md`) with the result type of this binding and the development check set.
`FunctionRun` is what the memo keeps: the results of the function styles by the index of their style, the
keys they name (`StyleKeys`), and whether one of them animates: what `runFunctionStyles` in `styled.ts` gives.

## Why it exists

`styled.ts` is at its size limit, and the memo needs a result type, a comparison for development and a
warning, which are one concern. The core owns the key (the props the functions read, and the theme); this
file is what is particular to this platform.

## The logic

```mermaid
flowchart TD
  make["createStyleMemo(isEnabled, isChecked, name)"] --> on{"isEnabled?"}
  on -->|"no"| none["undefined: styled.ts runs the functions every render"]
  on -->|"yes"| memo["createInputMemo with isSame and, with the checks, onStale"]
  memo --> dev{"isChecked?"}
  dev -->|"yes"| warn["never answers; when a run differs from the kept one: warnAboutStaleMemo(name), once"]
  dev -->|"no"| answer["recall answers an input it has seen"]
```

## What it guarantees

- A hit gives the run that the functions gave for the same props they read and the same theme object, so a
  function that is pure gives the same native styles on a hit as without the memo.
- `isSameRun` compares two runs by their text (`JSON.stringify`); a run that has none (a `BigInt`, a cycle) is
  taken as the same, so that the check never warns for what it cannot read, and never throws.

## Decisions

- The memo keeps the results of the functions, not the native style: converting a result to a native style
  depends on the condition (theme and color scheme of the provider), the window, the interaction and the
  direction, none of which is in the key, so keeping the native style would need all of them in it. The results
  are the same objects on a hit, which a later step can use as a key.
