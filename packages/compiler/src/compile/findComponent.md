# compile/findComponent.ts

Finds where the value of an export is written in its module, so that the plugin can put the plan around it.

## The model

The build knows an export by its name and its value; the code has to be found again. Only two forms are safe to wrap: the initialiser of a top-level `const` with a plain name, and the expression of a default export.

```mermaid
flowchart TD
  name["the export"] --> how{"how is it exported?"}
  how -->|"export const X"| local["its own name"]
  how -->|"export { a as X }"| local
  how -->|"export default a"| local
  how -->|"export default expression"| expression["the expression"]
  how -->|"from another module"| none["undefined"]
  local --> constant{"a top-level const of that name?"}
  constant -->|yes| expression
  constant -->|"no: let, var, a pattern"| none
  expression --> starts{"a call that starts with the styled imported from the binding?"}
  starts --> found["its place, its local name, isStyledCall"]
```

## Decided

- `isStyledCall` is true only when the call starts with a name that an `import` takes from an entry of the binding (`styled`, under any local name, or the default export of `@umber-style/styled`; the entries are in `packageNames.ts`). The plugin marks such a call as pure, so the bundler drops the component when nothing uses it. Another function called `styled` may do anything, so it is never marked.
- A template (`styled.i` with a template literal) is wrapped, not marked: the bundler does not drop a tagged template.
- Undefined is always a safe answer: the component works as it does without a plan.
