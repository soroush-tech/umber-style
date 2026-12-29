# extractPage.ts

## What it does

`createExtractor(state, writer)` makes what gives the CSS of a cache: `getFullRules(id)`, `extractPageParts`
and `extractPage`. `extractPageParts(classNames, options)` decides the CSS of one page from the class names
it holds: the layer order, the `@property` rules of the variables in use, the `@keyframes` rules that the
page's classes and the global rules use (and `options.animations`), the rule of the root theme that is in the
sheet (when the app declared it, or when a render declared it and the page's markup carries its style element), and the root that the page's marker names,
each theme class of the page with only the variables the page uses and its color-scheme, the global
rules of the page in the order they were inserted, and the rules of the classes in an order that depends on
the classes only. `extractPage` joins the two parts.

## Why it exists

A server renders many pages from one cache, and each page must carry what it uses and no more. The CSS is
decided from the classes of the page, not from what the cache holds, so pages rendered in any order get the
same CSS.

## The logic

```mermaid
flowchart TD
  ask["extractPageParts(classNames, options)"] --> wanted["wanted = classes and offered themes"]
  wanted --> ids["themeIds, classIds (sorted by key: by name, then the props classes by their base class)"]
  ids --> sets["pageSets: global sets of the app, rendered by the page, or carried"]
  sets --> kf["keyframesRules of the animations the classes and the sets use, and options.animations"]
  kf --> prune{"pruning?"}
  prune -->|yes| vars["collectPageVariables: the rules, the pinned names, and what the values of the themes refer to"]
  prune -->|no| allv["all variables of the themes"]
  vars --> props
  allv --> props["@property rules of the variables in use, minus those a carried theme element holds"]
  props --> themes["the root rule, then each theme class: the variables the page uses and its color-scheme"]
  themes --> parts["global: layer order, properties, keyframes, themes, global rules; classes: class rules"]
```

`getFullRules(id)` is, for a class, the list `insertedRules` itself; for a theme class or a root theme, the
list made the first time it is asked for and kept in `fullThemeRules` until `registerProperties` changes the
`@property` rules.

## The data

`carried` is the set of keys of the `<style href precedence>` elements that the document carries already:
their rules are left out. `rendered` is the ids that the page names in markers, with no style element: the global
sets it rendered, and its root theme (the marker of the outermost provider under a cache provider, whose rules are not left out as an element's are).
The sort key of a class is `0<id>`, or `1<after>|<id>` for a props class, made once for each class.

## What it guarantees

- It reads the cache and changes nothing, so pages rendered at once, or in any order, get the same CSS.
- A root theme that a render declared (`RootEntry.isRendered`) is part of the pages whose markup carries its
  style element, and of no other: pages with different outermost providers (one given `themes`, one with
  `isRoot`, one with a single theme, one with none) rendered one after the other on one engine each hold
  their own root rules and none of another page's. A root that the app declared (`engine.declareRoot` called
  by the app, not by a provider's render) is part of every page.
- A root theme that the markup names in `rendered` is part of that page, found by id in `CacheState.roots`, whichever root
  is in the sheet: pages that share one cache under a `CacheProvider`, rendered one after the other or interleaved,
  each hold their own root. It is added to the root of the sheet when that is the app's or carried.
- With `options.roots` (the ids that a render context recorded, `../server/renderContext.md`) a page holds
  exactly those root themes, found by id in `CacheState.roots` (which keeps every root given, so a root that
  a later render replaced is found), whatever the root in the sheet is and whether it is `isRendered`;
  an id the cache does not know is ignored. Without it the root in the sheet decides, as above.
- Names the cache made no rules for are ignored.
- Every props class comes after every class that is none, so after all that stand in front of it on an element: its
  base class, and the class of a static component that it wraps. Each of the two groups is by name, the props
  classes by the name of their base first.
- A theme class or a root theme is named by the hash of what it declares, so its full rules change with
  nothing else.

## Decisions

- The classes of a page are sorted by keys made once for each class, not in each comparison (the keys are
  distinct, so the order is the same).
- All props classes are last, not each right after its base (#307): the class of a wrapped component is another
  one in front of the props class, and by name it could come after it and win. The name of a props class is a hash
  that holds its base, so a props class is never the base of another and two groups are enough.
- `fullThemeRules` holds one list for each theme class and root theme asked for, which the cache already
  keeps for good: a server render asks for the full rules of every class of every element in each render (the
  style elements, `packages/react/src/server/styleElements.ts` of the React binding), and of the root theme with every variable of the
  theme (159 on a design system's page): they were made again each time.

## Limits

- A root theme is told to be a page's by the style element in its markup (`carried`), by the marker in its markup
  (`rendered`; under a cache provider), or by `options.roots` (Vue's render context). The React build puts the
  element there where it sends style elements, and the marker under a cache provider; neither is there under a
  style registry, nor with `hasServerStyleElements: false` outside a cache provider. Where a render declares its root and no element names it (those
  builds, and Vue with no context), the root is the app's: the one declared last is in every page, so render and extract one
  page before the next.

## Theme sets

The root set is the root theme of the page: all its blocks, each with the variables the page uses, as one
rule. A nested set is a theme id like a theme class: the page has it when it holds its class, and its rules are
those of its blocks with the variables the page uses. `getFullRules` of either is every variable of every block.
