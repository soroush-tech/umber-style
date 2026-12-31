# observeInView()

Starts the observer behind `on('enter')` by hand, for the places where nothing starts it.

## API

| Name            | What it is                                            |
| --------------- | ----------------------------------------------------- |
| `observeInView` | Starts the in-view observer and returns what stops it |

```text
observeInView(root?: Document): () => void
```

`observeInView(root?)` starts the observer of `on('enter')` by hand and returns the function that stops it; `root` is a document, the page's by default. You need it where nothing calls `on('enter')` in the browser and no styled component of a server component holds it: a server component that puts the class of `css()`, `apply()` or a sheet entry on a plain element, a `useStyle` there, or a global style ([Limits](#limits)). A compiled CSS file is not such a case: the module of the component, or the function base that the build leaves to the browser, calls `on('enter')` there. Call it in the browser only, in an effect for example: on a server it throws a `ReferenceError`.

- The stop function is not for one component: it stops the observer for every element of the page. In a browser without `timeline-trigger`, an element that has not been in view yet stays at its start until the observer is started again, by `observeInView()`, a later `on('enter')` call or a rule that the engine writes.
- While an observer runs, `observeInView(root)` does nothing, whatever its root. For a root of your own, stop the running one first. The observer reads the style sheets of that root, and the elements of the page are not watched while it runs.

## Examples

The observer started by hand, stopped, and then run on a document of your own:

```ts
observeInView() // the observer of the page, where nothing has started it
// The function it returns stops it for the whole page. A call while it runs returns the same one.
observeInView()()
// One root is watched at a time: with the page's observer stopped, a document of your own.
const stopFrame = observeInView(iframe.contentDocument as Document)
```

## Limits

- In server components, only `styled` starts the observer: a component of the server build whose own styles, or whose class from a style function, `mapProps`, the `style` prop or `className`, hold `on('enter')`. A plain element of a server file given the class of `css()`, `apply()` or an entry of a sheet, a `useStyle` there, and a global style do not, and nor does anything that renders no element of its own. Where a page has only those, call `observeInView()` once from a client component.
- The component that starts the observer is loaded by each page whose server components import `@umber-style/motion`, also one that renders no `on('enter')`: a framework takes the client components of a page from what its modules import. It adds the observer to the page's scripts, about 2.3 kB before compression (0.9 kB gzipped) in a production build of the App Router with Turbopack, and it is loaded in a browser with the native trigger too, where it starts nothing. It costs one more entry in the server component payload for each such element.
- In a development build and a browser without `timeline-trigger`, React can warn that `data-umber-in-view` is on an element of the server HTML before React has hydrated it, since the observer starts while the page hydrates. It is seen with an element in view on load, most often on a page or a part of it that hydrates late. It is harmless: a production build does not compare the attributes, and there the animation played once, as it should (a Next.js page in Chromium with the native trigger turned off). To silence it, give that element `suppressHydrationWarning`; React then reports no other mismatch of its attributes or its text either.
- There is one in-view observer for the page: the function `observeInView()` returns stops it for every element, and while it watches a root of your own, the elements of the page are not watched ([API](#api)).
- The fallback finds its elements in the page's stylesheets, and a stylesheet of another origin cannot be read: an `enter` rule served from another origin's stylesheet is not found, and its element stays at its start in a browser without `timeline-trigger`.
