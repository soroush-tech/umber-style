# engineTypes.ts

## What it does

Declares the types of the engine: `Engine<T>`, the object a binding builds on; `Styler`, what `createStyler`
makes for one component; `ThemeText`, the variables of a theme as text; `BindingOptions`, the options of a
binding's `createStyle`; `ThemeScopeValue`, the wrapper of a nested theme provider, and `MediaQueryOptions`, the
options of `useMediaQuery`, which React Native and the umbrella declared each for itself; and, for the parts of the engine, `EngineFamily` and `FamilyTokens`. It holds no
value and no code.

## Why it exists

The members of an engine are made in `createEngine.ts` and `engineStyler.ts`. The type they write to is the
contract between them, and the bindings import it: it has a file of its own so that none of the parts owns it.

## The logic

```mermaid
flowchart LR
  types["engineTypes.ts"] --> styler["engineStyler.ts: Styler"]
  types --> create["createEngine.ts: Engine, EngineFamily, ThemeText"]
  index["engine/index.ts"] --> types
```

## The data

`EngineFamily<T>` is what the engines of one theme share (`createEngine.md`): the base theme, the theme as it
was given, the engine of each cache, the tokens last made for each prefix, the memo of themes by contents,
and the plugins of their caches (`configure({ plugins })`; none for an engine of `createEngine`).

## Decisions

- The doc comment of each member of `Engine` is the reference for it; this file adds none.

## Limits

- Only types: an edit that adds a value here belongs in the file of the part that makes it.
