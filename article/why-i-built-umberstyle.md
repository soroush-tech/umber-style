# The border on the wrong side: why I built UmberStyle

I had two phones in front of me, an iPhone and an Android, showing the same screen of blue boxes. One box had a black border on its left. I switched the app to right-to-left, the way an Arabic or Persian reader would see it, and the border was supposed to move to the right.

On Android it moved, but the space reserved for it stayed behind on the left, so the border sat on top of the content. On the iPhone it did not move at all.

All my tests were green. A test on my computer checks numbers, and no number was wrong. Nothing in it had drawn the border and looked at it.

That border says a lot about what UmberStyle is. It is a styling engine for React, Vue, React Native and plain JavaScript, and much of the work goes into making one style behave in all the places a style can end up.

## All that work for a dark mode

I maintain [Gild UI](https://github.com/soroush-tech/gild-ui), a component library with a version for React, one for Vue and one for React Native. Three platforms, one design, and a theme that every component has to follow.

On the web, changing a theme from JavaScript can be surprisingly wasteful. Somebody clicks "dark mode", and component after component runs again to find out that a grey is now another grey. The text has not changed and neither has the layout. All that work is for a handful of colours.

Browsers have had an answer to this for years. A CSS variable can change its value, and everything that reads it is repainted, with no JavaScript involved. So I wanted an engine where the theme is made of variables from the start, and where writing a style still feels like writing TypeScript:

```tsx
const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  padding: theme.space[2],
  '&:hover': { opacity: 0.8 },
}))
```

This looks as if it reads a colour. On the web, `theme.palette.primary` is a reference to a variable, so the button becomes one class, and that class is right in the light theme, in the dark one, and in a theme somebody adds next year.

Switching the theme of a page changes one attribute on `<html>`. No styled component renders again. The few that do are the ones that ask for the theme itself, like the switch that shows which theme is on.

## Then the page had to turn around

Persian, Arabic and Hebrew are read from right to left, and a layout has to turn with them. Margins change sides, and so do icons, corners, shadows, and the little arrow that says "next". It is often the last thing a team thinks about, and by then the code is full of `marginLeft`.

I did not want a second stylesheet, and I did not want every component to know the direction. What worked in the end was to let one class carry both:

```tsx
configure({ prefix: 'app', plugins: [rtl()] })

const Item = styled('li', { name: 'Item' })({
  marginLeft: 8,
  textAlign: 'left',
})
```

The engine writes the style twice, once for each direction, and the browser picks. Shortened a little, the CSS is this:

```css
.app-item:where(:dir(ltr)) {
  margin-left: 8px;
  text-align: left;
}
.app-item:where(:dir(rtl)) {
  margin-right: 8px;
  text-align: right;
}
```

After that, turning a whole page is one line, `document.documentElement.dir = 'rtl'`, and again nothing renders. Even a loading shimmer changes direction and sweeps the way people read.

There are always a few things that must stay where they are, and a few that need their own answer on each side. Those have two small helpers:

```tsx
const Tooltip = styled('div', { name: 'Tooltip' })({
  left: keep(16), // stays on the left in both directions
  transformOrigin: dir({ ltr: 'top left', rtl: 'top right' }),
})
```

## The phones had other ideas

React Native has no CSS. There are no variables, no cascade, and nothing that picks a direction for a class. The names are the same there, `styled`, `ThemeProvider` and the rest, but the engine hands over real values, and when the theme changes, the components that read it do render again. The magic of the web stays on the web.

React Native also turns part of a layout around by itself, and each platform has its own opinion about which part. That is where the border on the wrong side came from.

In the end I built a small app for it. Every blue shape has a red ring drawn where it must land, and the ring is plain React Native, so the engine cannot fool itself. I went through it on both phones, in both directions, box by box. A later page of the same app, for animations, caught a box that held on to its left and its right edge at the same time.

Most of version 0.29 came out of that app. It is [in the repository](https://github.com/soroush-tech/umber-style/tree/main/examples/react-native-direction), rings and all.

## What it costs

None of this is free, and I would rather say so here than have somebody find it in production.

UmberStyle is big. I compared version 0.8 with the styling library my design system used before. It added 37.5 kB to a small app, gzipped, where the old one added 10.7 kB. The very first render was slower too, between 1.6 and 3 times on a page of 48 elements. What improved was everything after that: a component whose class does not depend on its props rendered again about four times faster.

That trade makes sense for an application that stays open all day, with more than one theme, more than one language or more than one platform. For a landing page with a single look, plain CSS is the better choice.

The first render has since become its own project. There is now an optional compiler that moves the fixed part of each exported component into a real `.css` file. On a test page with 300 components it took the first render from 20.9 ms to 11.3 ms. It deserves an article of its own.

The [performance page](https://github.com/soroush-tech/umber-style/blob/main/docs/performance.md) has all the tables, including the rows where UmberStyle loses.

## Learning to distrust myself

A styling engine sits under everything, so a small mistake in it shows up on every screen. Every package has 100% coverage, and a pull request fails without it. The border showed that coverage is not enough, so the questions only a browser can answer are asked in real ones, in Chromium, Firefox and WebKit, and the questions only a phone can answer have the app with the rings. Each change also races against the last release, and a clear slowdown stops it. And every guide in the documentation ends with a section called "Limits", where I write down what does not work and what I have not checked.

Some mistakes are mine to prevent in other people's code too. This is the classic one:

```tsx
padding: `${theme.space[2] * 2}px`
```

It looks perfectly reasonable. But that token is a variable, and a variable times two is not a number, so the browser receives `padding: NaNpx` and quietly ignores it. TypeScript refuses the line when the theme is typed. For plain JavaScript there is a lint rule that catches it and points to `multiply(theme.space[2], 2)`, which becomes a proper `calc()`.

While checking that example for this article, I found that the rule's own suggestion left the `px` behind and was broken as well. It will be fixed in 0.29.

## Where it is today

[UmberStyle](https://github.com/soroush-tech/umber-style) is still before 1.0. From here on we promise to keep the API stable: if something has to change, the old way keeps working until 1.0, with a warning first. It already runs [Gild UI](https://github.com/soroush-tech/gild-ui), our design system library, on the web and on phones.

Installing it is one line, with `@umber-style/vue` and `@umber-style/react-native` for the other platforms:

```sh
npm install @umber-style/react
```

There are also examples that open in the browser, with nothing to install:

- [React](https://stackblitz.com/github/soroush-tech/umber-style/tree/main/examples/showcase?file=src/App.tsx)
- [Vue](https://stackblitz.com/github/soroush-tech/umber-style/tree/main/examples/vue?file=src/App.vue)
- [Next.js](https://stackblitz.com/github/soroush-tech/umber-style/tree/main/examples/next?file=app/page.tsx), on the development server, so without the compiler
- [Right to left](https://stackblitz.com/github/soroush-tech/umber-style/tree/main/examples/react-direction?file=src/App.tsx), with the red rings

The last one is the one I am most curious about, and I would love to hear from people who read from right to left every day. The [issues](https://github.com/soroush-tech/umber-style/issues) are open.
