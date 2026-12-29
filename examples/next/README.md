# UmberStyle with Next.js

Two routes on `@umber-style/react` and `@umber-style/next`: Next.js 16.5 App Router, React 19.3,
TypeScript, no CSS files and no hand-written `style` attribute.

## Run

It installs the published `@umber-style/*` packages from npm, as an app does: it is not part of the
pnpm workspace of this repository. In this folder:

```sh
npm install
npm run dev
```

`npm run dev:webpack` runs `next dev --webpack`, for where Turbopack has no native code (StackBlitz
starts it). `npm run typecheck` checks the types, and `npm run build`, then `npm start`, serves a
production build.

## Layout

`app/style.ts` (the themes and `createStyle`, imported by both sides), `app/layout.tsx` (`ThemeScript`,
`StyleRegistry`, `ThemeProvider`, `Global`), `app/ui.tsx` (styled components), `app/nav.tsx` (links and
the theme switch), `app/page.tsx` and `app/counter.tsx`, and `app/components/` (the second route).

## Shows

Styled server components on both routes; styled client components with state, variants and
`keyframes`; extending; the registry; themes (light, dark, system) with a switch and no flash.

## Not shown

- A content security policy, partial prerendering and the edge runtime: see
  [the docs page](https://github.com/soroush-tech/umber-style/blob/main/docs/nextjs.md).
- `useTheme()` in a server component reads the base theme, not the chosen one; the CSS variables
  follow the choice.
- Motion, right to left and the other packages: see the [showcase](../showcase).
