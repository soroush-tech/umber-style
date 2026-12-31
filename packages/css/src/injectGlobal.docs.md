# injectGlobal()

Writes global rules.

## API

```text
injectGlobal(...styles: InjectGlobalInput[]): void
injectGlobal(template: TemplateStringsArray, ...values: unknown[]): void
```

`injectGlobal` writes global rules at once: selectors (`body`, `html, body`, `*::before`) and at-rules (`@media (...)` holding selectors, `@font-face`) as keys, a selector's style written as a class's is. They stay; rules of the same text are written once. It takes several objects, lists and falsy values, in order, or a tagged template.

The `@keyframes` rules of the animation names the rules use are written before them. A set of rules whose id [`hydrate`](instance.docs.md) marked is not written.

It has no options and returns nothing. A function in a template throws a `TypeError`, and so does template text that cannot be read.

Types: `InjectGlobalFunction`, `InjectGlobalInput`. `GlobalStyleObject` is on [the types page](types.docs.md).

## Examples

Objects and a template:

```ts
injectGlobal({ body: { margin: 0 }, '@media (min-width: 40em)': { html: { fontSize: 18 } } })
// sheet.rules is ['body{margin:0;}', '@media (min-width: 40em){html{font-size:18px;}}']

const margin = 0
void injectGlobal`
  body { margin: ${margin}; }
`
```
