# scope.ts

## What it does

Holds the vocabulary of conditional styles: the keys `@theme <themeClass>`, `@theme name:<name>` and `@scheme dark|light`, the
marker classes `<prefix>-boundary` and `<prefix>-scheme-<scheme>`, the class string of a theme, the
`@scope` rule that limits a style to the elements below a start and above a limit, and the guard selector
for "no scheme marker anywhere above" (and, for a page with a theme set, "no attribute either"). It has no
state; each function is a string builder or a parser of a key. The one thing it types for others to fill is
`ThemeSetScope`, which the cache keeps in its `Scoping`.

## Why it exists

A style can say "when the nearest theme is X" or "when the nearest color scheme is dark", even when themes
nest. That needs a limit: the rule must stop at the next theme boundary. The names of the markers, the
format of the keys and the shape of the `@scope` rule must be the same in the writer (`serialize.ts`), in
the cache and in the bindings that put the classes on elements. They live here so that there is one
definition. Importers: `serialize.ts` (compiles a condition key), `../engine/createEngine.ts`, `../sheet/globalStyles.ts`,
`../sheet/keyframes.ts` and `../cache/findInvalidValues.ts`, `index.ts` re-exports the types of the keys and `DEFAULT_SCOPING` (the default scoping of
`compileRules`), and `../internal.ts` the rest, for the bindings.

## The logic

```mermaid
flowchart TD
  key["style key"] --> read{"readCondition(key)"}
  read -->|"starts with '@theme name:' and a valid name"| name["kind name, name = rest"]
  read -->|"starts with '@theme '"| theme["kind theme, id = rest"]
  read -->|"starts with '@scheme ' and light or dark"| scheme["kind scheme"]
  read -->|"anything else"| none["undefined: not a condition"]
  theme --> scope1["start .id, limit .prefix-boundary"]
  scheme --> scope2["start .prefix-scheme-X, limits both scheme markers"]
  scope1 --> rule["createScopeRule: @scope (start) to (limits){rules}"]
  scope2 --> rule
  scope2 --> guard["createNoSchemeGuard: :where(:not(markers, markers *)), with the attribute when the page has a set"]
  name --> scope3["start [attr=name], limit [attr]; createNoAttributeGuard for the page with no attribute"]
  scope3 --> rule
  elem["createThemeClassName(prefix, id, colorScheme)"] --> sch{"colorScheme is light or dark?"}
  sch -->|yes| withMark["id + boundary + scheme marker"]
  sch -->|"no (light dark, or none)"| noMark["id + boundary"]
```

`createThemeKey`, `createThemeNameKey` and `createSchemeKey` make the keys; `readCondition` reads them back and returns
`undefined` for any other key, including `@scheme blue` and `@themes x`. The compiler in `serialize.ts` uses
the start and limit above. For a scheme condition it writes the scoped rule and, as well, a
`@media (prefers-color-scheme: ...)` rule whose selector ends with the guard, so that the system preference
decides where no marker is present. A name condition is a `@theme` key whose id is `name:<name>`: a theme class
id never holds a colon (a prefix is lowercase letters, digits and hyphens), so the two never meet, and
`ThemeKey` and every type that takes a theme key stay as they were. `createThemeNameKey` throws a `TypeError`
for a name that is not letters, digits, underscores and hyphens, since the name is written into an
attribute selector, and `readCondition` returns `undefined` for such a key written by hand.

## The data

`Condition` is `{ kind: 'theme', id }`, `{ kind: 'name', name }` or `{ kind: 'scheme', scheme }`. `Scoping` is
`{ prefix, hasScope }` and, once a provider with `themes` has declared its set, `themeSet`: a `ThemeSetScope`,
`{ attribute, schemes, defaultName, system, follow }` (the attribute of the name on `<html>`, the light or dark scheme
of each name that has one, and what the page shows with no attribute: a name, or the two names that `'system'`
picks; `follow`, the two names an element marked `system` shows, under a named default). `DEFAULT_SCOPING` is `{ prefix: 'css', hasScope: true }` with no set. Examples from `scope.test.ts`:
`createThemeClassName('u', 'u-theme-a', 'dark')` is `'u-theme-a u-boundary u-scheme-dark'`;
`createScopeRule('.a', '.b', ['.c{x:y;}', '.d{x:z;}'])` is `'@scope (.a) to (.b){.c{x:y;}.d{x:z;}}'`;
`createNoSchemeGuard('u')` is
`:where(:not(.u-scheme-light,.u-scheme-dark,.u-scheme-light *,.u-scheme-dark *))`; with the attribute
`data-theme` it also lists `[data-theme],[data-theme] *`. `createNoAttributeGuard('data-theme')` is
`:where(:not([data-theme],[data-theme] *))`.

## What it guarantees

- A theme class string always carries the boundary marker, so any themed element can be a scope limit.
- The scheme marker is added only for `light` or `dark`; `light dark` and no scheme add none.
- The guards have specificity 0 (they are inside `:where`).
- Nothing touches a browser global.

## Decisions

- A limit is written relative to the scope root, so the root is never cut by its own marker; the comment on
  `createScopeRule` says this was checked in a browser (`to (.x)` and `to (:scope .x)` agree).
- `hasScope` exists so that a cache can fall back to a plain descendant selector; the comment in
  `Scoping` notes that without it nesting is wrong for nested themes.
- The reason the default prefix is `css` is not recorded in the code.
- `Scoping.themeSet` is the one mutable member: the cache sets it when a provider declares its set, and every
  compile context of the cache shares the object, so a style compiled after reads it. A style compiled
  before keeps its rules (a class is made once).
- `DEFAULT_SCOPE_ATTRIBUTE` repeats the `data-theme` of the theme set so that the style folder needs nothing
  from the theme folder.

## Limits

- Only `light` and `dark` are scheme names; any other name is not a condition.
- The plain descendant form (without `hasScope`) does not stop at a limit; `serialize.ts` states this.
