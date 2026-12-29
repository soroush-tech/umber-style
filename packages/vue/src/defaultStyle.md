# defaultStyle.ts

## What it does

`createDefaultStyle()` returns the members that an app imports from the package root: `configure`,
`getEngine`, `styled`, `StyleSheet`, `useStyle`, `useStyleValue`, `useCache`, `useTheme`, `ThemeProvider`, `ThemeScope`, `useThemeClass`,
`apply`, `css`, `when`, `whenScheme`, `themeClass`, `keyframes`, `globalStyles` and `Global`. Each forwards to
a style that is made on first use. A definition (`styled(...)(...)`, `StyleSheet.create`, `css`) only records:
it makes a stand-in or a deferred value, so a module can define before `configure` runs.

## Why it exists

An app imports `styled` and calls `configure({ theme, prefix, ... })` after other modules may already have
created sheets and styled components. The engine can only be made once the options are known, so this file
makes it lazily and records `configure`'s options until then. `index.ts` is the only caller. The core
helpers `createLazyEngine`, `createDeferredRecord`, `createDeferredObject`, `createDeferredThemedSheet`,
`createLazyStyled` and `withTagShorthands` carry the laziness, and `createConfiguration` the rule for a second
`configure`.

## The logic

```mermaid
flowchart TD
  cfg["configure(options)"] --> first{"configured before?"}
  first -->|"no"| used{"style already made?"}
  used -->|"yes"| err["throws: must be called before the default style is used"]
  used -->|"no"| pend["options kept"]
  first -->|"yes"| compared{"development or test?"}
  compared -->|"no"| noop["nothing: the first call wins"]
  compared -->|"yes"| same{"same options by value?"}
  same -->|"yes"| noop
  same -->|"no"| dev{"development?"}
  dev -->|"no"| err2["throws (test): configure was already called."]
  dev -->|"yes"| repl["warn, new options, style dropped, version + 1"]
  get["getStyle"] --> b{"bound yet?"}
  b -->|"yes"| ret["the bound style"]
  b -->|"no"| eng{"pending.engine given?"}
  eng -->|"yes"| e1["use it"]
  eng -->|"no"| e2["createLazyEngine(pending)"]
  e1 --> th{"pickServerTheme(pending)?"}
  e2 --> th
  th -->|"yes"| set["engine.setTheme"]
  th -->|"no"| bd["bindEngine"]
  set --> bd
  bd --> ret
  styled["styled(tag)(...styles)"] --> defer["a stand-in functional component: the real one is made on its first render"]
  fsheet["StyleSheet.create(function)"] --> d4["a stand-in sheet: handles at once, resolve makes the real one"]
  sheet["StyleSheet.create(object)"] --> d2["deferred record"]
  stand["ThemeProvider, ThemeScope, Global"] --> d3["stand-in components that render the real one after setup"]
```

Its `styled` is typed `Styled<ThemeRefs<Theme>>` through `Style<Theme>['styled']`: the references a web style function sees (#11).

## What stays here

The machinery that the four default styles share (the options and the rule for a second `configure`, the bind on first use, the `version`, the forwarding of each member by name and the deferred `StyleSheet.create` and `css`) is `createDeferredStyle` of the core (`packages/core/src/engine/deferredStyle.ts`), and the engine of the options is `createConfiguredEngine`. This file keeps what only Vue has: `bindEngine(engine)`, `styled` as a stand-in function that declares two parameters (so Vue gives it its context) and has `inheritAttrs: false`, `ThemeProvider`, `ThemeScope` and `Global` as `defineComponent` stand-ins that look up the real component in `setup`, and sheets whose handles hold `null` (`isMerged`).

## The data

`DefaultStyleOptions` is `BindingOptions<Theme>` plus `serverTheme`, its deprecated alias `theme`, and `plugins`
(what each declaration goes through before it is written, as in the React binding). Vue has no
server components, so either one is the base theme that components read with no provider above (the name is
the React binding's, so one setup module runs on both); with both, `serverTheme` wins and a development
build warns. The options are the shared configuration (`createConfiguration`: one for the program, read by every
binding); the style once made, and the `version` that counts the times it was dropped for other options,
are `createDeferredStyle`'s.

## What it guarantees

- `configure` is once for the program and shared with every other binding (`packages/core/src/engine/configuration.md` of the core):
  the first call throws
  `configure must be called before the default style is used.` once the style is made. A later call is
  compared only in development and in test: the same options by value do nothing; other options throw
  `configure was already called.` in test, and in development they replace the first ones with a warning
  and the style binds again. Anywhere else (production, no `NODE_ENV`, a browser with no `process`) the
  first call wins and a later one does nothing.
- A definition binds nothing: `styled(...)(...)` returns a stand-in functional component (it declares two
  parameters, so Vue gives it its context, and `inheritAttrs` is false) that makes the real one on its first
  render. Its statics (`_styles`, `_tag`, `_shouldForwardProp`, `_target`) are getters that give what the
  definition was given and make nothing, and its selector (`${Card}:hover &`) is that of its `target` with no engine; without a `target`,
  reading it makes the real component, which binds the style.
- The options are read from the definition when the real component is made, so a tool that replaced them there, to
  add a key of its own (`withPlan` of `@umber-style/vite-vue`), finds it in the engine, as in the React binding.
- Reading `styled.div` and the other tag shorthands makes nothing, so `Object.assign(wrapper, styled)`,
  which reads every tag, leaves `configure` open.
- An object sheet and a `css()` entry are deferred, so a module can create them before `configure`.
- `keyframes` and `globalStyles` need no engine and work before `configure`.
- `getEngine()` makes the style, and so ends the `configure` window.
- The stand-in `ThemeProvider`, `ThemeScope` and `Global` look up the real component in `setup`, so the engine
  exists by then; they pass attributes and slots through.

## Decisions

- Lazy binding rather than a required `configure` call: module load order belongs to the app.
- `useStyle` binds, as a hook does; a function sheet does not (a stand-in whose handles are read at once, and
  whose key holds `null` as the bound sheet's does, because Vue merges the objects of a list).
- `pending.engine` lets an app give an engine to share; otherwise a lazy engine is made from the options.
