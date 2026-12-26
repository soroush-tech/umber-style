# compile/environment.ts

Finds out whether the base of a component could be another one in a browser than in the build, which runs it in Node.

## Why it exists

Without a plan, a base that differs is harmless: the browser makes its own class and its name is the hash of its rules. With a plan the browser believes the name that the build found, so a difference is a wrong style. A component that may differ gets no plan. It still has its CSS in the file, and the browser works its class out as before.

## The model

`findEnvironmentRead(code)` looks for the first place in the code that gives another answer in Node, or at another time, **without an error**: `typeof window`, `navigator`, `import.meta.env.SSR`, `import.meta.hot` and `import.meta.url` (the module is run as the development server runs it), a date, a random number. A plain `window.x` is not in the list, because it throws in Node: the module then stays at run time as a whole.

`readDependencies(code, program, name)` narrows the module of the component to what its value can depend on, so that an event handler in the same file does no harm.

```mermaid
flowchart TD
  body["each top-level statement"] --> kind{"what is it?"}
  kind -->|"import, or export of names"| skip["left out"]
  kind -->|"const or function"| wait["waits for its name to be used"]
  kind -->|"anything else"| take["taken: it may change what is declared"]
  take --> words["its words"]
  name["the name of the component"] --> words
  words --> match{"a waiting declaration has one of them?"}
  match -->|yes| take2["taken, and its words are added"] --> match
  match -->|no| done["the text of what was taken"]
```

## Decided

- Words, not scopes: a word in a string or a comment counts as a use. The mistake is on the safe side, and there is no analysis of scopes to get wrong.
- The modules that the component's module imports are read whole (`findImportedRead` in `moduleGraph.ts`), as is a function that the component names.
- `let`, `var`, a class and a destructuring are always taken: what they hold can change, or is not one name.

## Limits

- A `node_modules` package that answers differently in Node is not read. Nor is a value that the app changes before the first render and that a style function reads from its module. `docs/vite.md` states both.
