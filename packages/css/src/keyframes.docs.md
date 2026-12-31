# keyframes()

An animation name from its steps.

## API

```text
keyframes(steps: KeyframesSteps): string
keyframes(template: TemplateStringsArray, ...values: unknown[]): string
```

`keyframes` takes the steps of an animation, as an object or as a tagged template, and returns its name. It writes the `@keyframes` rule at once.

The name is a hash of the steps, so equal steps give the same name everywhere, and the rule is written once for each cache. The core's own `keyframes` only registers a name and writes the rule when a class uses it; this one writes it as well, because the name is a string that can go anywhere: into a style sheet of the app, into a class of another cache, or into a style that a script sets, where no class of this cache would bring the rule. A class of any cache of UmberStyle that uses the name still gets the rule written in its own cache, before the class.

It has no options. A function in a template throws a `TypeError`, as in [`css`](css.docs.md): there is no theme to call it with.

Types: `KeyframesFunction`. `KeyframesSteps` is on [the types page](types.docs.md).

## Examples

Steps as an object and as a template give the same name:

```ts
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
// fade is 'keyframes-<hash>'
// sheet.rules is [`@keyframes ${fade}{0%{opacity:0;}100%{opacity:1;}}`]

const to = 1
const same = keyframes`
  from { opacity: 0; }
  to { opacity: ${to}; }
` // the same name
```

An animation of one instance used by a class of another:

```ts
const spin = keyframes({ to: { transform: 'rotate(360deg)' } }) // in one instance
const name = css({ animation: `${spin} 1s linear infinite` }) // in another
// the other's sheet.rules is
// [`@keyframes ${spin}{100%{transform:rotate(360deg);}}`, `.${name}{animation:${spin} 1s linear infinite;}`]
```
