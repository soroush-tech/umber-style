# Ten styles and one prop: how the UmberStyle compiler came to be

There is an old complaint about styling with JavaScript, and it is a fair one. A button has ten styles that never change. They are known the moment the code is written. And still every browser that opens the page has to build them again: read the objects, turn them into CSS, invent a class name, insert the rules.

The obvious cure is to do that work once, when the app is built, and ship a CSS file. Then the button gets a `size` prop, and its padding depends on it, and the cure becomes complicated. Nobody knows at build time which size a page will ask for.

UmberStyle started as a runtime engine, so the complaint was about my own code. I wanted the CSS file, but I did not want to give up the `size` prop for it. This is the story of how both fit into one component.

## Drawing a line through a button

Here is that button:

```ts
export const Button = styled('button', { name: 'Button' })<{ size: number }>(
  ({ theme }) => ({ color: theme.palette.primary, border: 0 }),
  { '&:hover': { opacity: 0.8 } },
  ({ size }) => ({ padding: size * 4 })
)
```

It has three styles, and only the last one needs a prop. So there is a natural line through the component, just above `size`. Everything over the line can be written when the app is built, and everything under it has to wait for the browser.

That is all the compiler does. For this button it writes the following, with the names shortened:

```css
.button {
  color: var(--palette-primary);
  border: 0;
}
.button:hover {
  opacity: 0.8;
}
```

The padding becomes a second class when the button renders, as it always did. One prop no longer drags ten fixed styles into the browser with it.

The first style is a function of the theme, and it still ends up in the file. That works because of an older decision. On the web, a theme in UmberStyle is made of CSS variables, so the text of this rule is the same in the light theme and in the dark one. One class in one file serves them all.

Two habits follow from this. Styles that read props go last, and components are exported, because the compiler only sees what a module exports.

## Asking the engine instead of guessing

I did not want a compiler that reads source code and tries to understand it. Real components import constants, call helper functions and share objects between files, and a program that only reads the text has to guess at all of that.

So the build simply runs the component files in Node, and asks the engine what it would have written. It is the same engine that runs in the browser, so it gives the same answer.

Almost always, that is. A style can check whether `window` exists, or read the date, and then Node and the browser disagree. The build looks for such code, leaves that component to the browser, and says which one and why:

```text
the browser still works out the class of 1 compiled export(s), whose CSS is in a file:
Sided of src/sided.ts (it depends on typeof window in src/side.ts).
```

It does not catch everything. A package in `node_modules` that behaves differently in Node can slip past, and the documentation says so.

## The button that shrank

The most interesting problem was a bug that hides behind a lazy route.

The two classes of the button are equally strong, so the one that comes later in the page wins. It has to be the one with the padding. On the first page, it is.

Then somebody opens a route that loads its own code. A new CSS file arrives, a minute after everything else, and lands at the end of the page. Now the fixed class comes last. The large button turns into a default one, only on that route, and only after clicking around. I would not want to receive that bug report.

Browsers have a quiet corner for this, called adopted style sheets. Whatever is in them counts as later than every file and every style element in the document, no matter when those arrive. With the compiler on, UmberStyle keeps its own rules there, and the button keeps its size.

On Next.js the compiler is more careful still. A component that a page only loads with `next/dynamic` or `import()` is left alone and works as it did before.

## The same CSS, twice

Server rendering brought the next surprise. The server writes the styles into the HTML, so the page looks right before any script has run. With the compiler on, the same rules were also in a CSS file. The page was perfect, and every visitor downloaded part of it twice.

On Next.js this is now taken care of, for server components and client components alike. The server knows which components were compiled and sends no rule for their fixed part.

With Vite, the server belongs to the app, so the app has to say which files it links. The build leaves a small list behind, and one call when the server starts makes use of it:

```ts
import { readFileSync } from 'node:fs'
import { leaveOut } from '@umber-style/vite-react/runtime' // '@umber-style/vite-vue/runtime' for Vue

const read = (file: string) => JSON.parse(readFileSync(`dist/client/.vite/${file}`, 'utf8'))

// manifest.json is written when build.manifest is true in the Vite config.
leaveOut(read('umber.json'), read('manifest.json')['index.html'].css)
```

The styles that read props stay in the HTML, so the page is still complete without a script. Only files that every page links belong in that call. A component whose file is missing would have no fixed styles until the script runs.

## Measuring it again

An early test page had shown a wonderful number, a first render of 23.5 ms that dropped to 7.2. I had it in the first draft of this article.

Before publishing, I built a new page with the packages of version 0.29. It has 300 components, each with twelve declarations of its own and a hover style, built with and without the compiler, and loaded 30 times each in Chromium on a fast desktop. The gain was still there, but it was smaller. These are the numbers I trust:

| First render, Vite and React | Without | With the compiler |
| ---------------------------- | ------: | ----------------: |
| Only fixed styles            | 20.9 ms |           11.3 ms |
| Fixed styles and one prop    | 23.8 ms |           16.3 ms |

The milliseconds belong to that desktop and that hour. Later the same day the same pages took almost twice as long, and the compiler still saved about a third on the second one.

The HTML shrinks more. This is the page with fixed styles and one prop, gzipped:

| HTML from the server       | Without | With the compiler |
| -------------------------- | ------: | ----------------: |
| Vite, with `leaveOut`      | 23.0 kB |           10.1 kB |
| Next.js, client components | 24.9 kB |           12.3 kB |
| Next.js, server components | 50.1 kB |           26.0 kB |

The CSS file adds 9.2 kB, so a first visit to the client page comes to 21.5 kB in place of 24.9. After that the browser has the file, and only the smaller HTML travels.

Some things did not improve. The JavaScript grew by about 6.6 kB, because the styles stay in it for the cases that still need them. Later renders take about as long as before. The build is slower, since it runs the modules: an app with 1,000 small ones took 0.7 seconds where it had taken 0.2. And a small page gains nothing, because it loads one more file to save a few rules.

So the compiler is optional, and I expect many apps to be fine without it. It earns its place on pages with many components, where the first load matters.

## Turning it on

With Vite 8 it is a plugin, for React and for Vue:

```ts
// vite.config.ts
import { umber } from '@umber-style/vite-react' // '@umber-style/vite-vue' for Vue

export default {
  plugins: [umber()],
}
```

With Next.js 16.3 or later, on the App Router and Turbopack, it wraps the config. Turbopack has no plugins that can do this, so the build borrows Vite to run the modules, and `vite` has to be installed too:

```ts
// next.config.ts
import { withUmber } from '@umber-style/turbopack-next'

export default withUmber({ reactStrictMode: true })
```

In both cases the engine has to know that some classes are already written:

```ts
// setup.ts
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime' // '@umber-style/turbopack-next/runtime' for Next.js

configure({ plugins: [compiled()] })
```

An app with a theme gives it here as `serverTheme`. The file is imported first in the entry, and on Next.js in the modules that call `styled`, so that it runs on the server as well. Nuxt needs less: the UmberStyle module has a `compile` option that adds the plugin.

Nothing changes during development. `vite dev` and `next dev` work as if the compiler were not there.

## What I have not seen yet

The guides for [Vite](https://github.com/soroush-tech/umber-style/blob/main/docs/vite.md) and [Next.js](https://github.com/soroush-tech/umber-style/blob/main/docs/turbopack.md) list every case that stays in the browser, and every limit I know of.

What I do not know is how it behaves far from my desk. I have tested the compiled pages in Chromium only, and my 300 components were made by a script. A real app is messier and more interesting. If somebody tries it on one, in Firefox or Safari or just on a slow laptop, I would love to see the numbers in an [issue](https://github.com/soroush-tech/umber-style/issues), and I mean the disappointing ones too.

The engine itself, with examples that open in the browser, is at [UmberStyle](https://github.com/soroush-tech/umber-style). It is open source, under the MIT license.
