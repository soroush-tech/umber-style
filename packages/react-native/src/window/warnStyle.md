# warnStyle.ts

## What it does

Development warnings for what the types cannot reject: `warnAboutValues` (a style value that was not
converted and is wrong on React Native), `warnAboutDroppedKey` (a web-only key that is dropped by mistake),
`warnAboutQuery` (a `useMediaQuery` text the binding cannot evaluate), `warnAboutIgnoredOptions` (options
of `createStyle` or `configure` that are only for the web), `warnAboutUnheldState` (a function style that
names `hovered` or `focused` in a component that keeps no such state), `warnAboutMotion` (a message of the
animated entry about a value it cannot read or the library would reject), `warnAboutMarked` (a marked value that no plugin reads and no handler resolves, with `console.error`), `warnAboutStaleMemo` (a function style of a component with the input memo gave something else for an input it had kept: it read something besides its props and the theme; the warning names the component and the props read), and `warnAboutLateMotion` (a
function style that starts an animation in a mounted instance of a component whose object styles name none, so that it is mounted again), `warnAboutLayoutTransition` (#298: a component is given the `layout` of `useLayoutTransition` and the animated entry is not on), and `warnAboutDeprecatedOptions` (#222: `lengthKeys` given to `createStyle` or `configure`, which works and goes in 1.0; `bindHolder` (so `createStyle`) calls it, and `configure` of the default style too, so it warns at `configure` and the shared `warned` set keeps it to one message, #235; `timeKeys` is not read here, so `warnAboutIgnoredOptions` already names it).

## Why it exists

A shared source can carry values that mean something on the web and nothing on React Native: a shorthand
`'8px 16px'`, `calc(...)`, `currentColor`, `em` or `vh` lengths, selectors, at-rules. Dropping or passing
them silently hides the mistake. This file says what is wrong and what to write instead. `../styled/toNativeStyle.ts`
calls the first two, `windowState.ts` the third, `../style/createStyle.ts` the fourth, `../styled/styled.ts` the fifth and the
last, and the animated entry (`../motion/animatedDriver.ts`, `../motion/motionSteps.ts`) `warnAboutMotion`. Its switch,
`isDevelopment` (`NODE_ENV` is not `production`), is exported for `devGuard.ts`, whose checks of the
functions an app gives the binding turn on where its warnings do.

## The logic

```mermaid
flowchart TD
  invoked["a warn function"] --> dev{"development: process exists and not production?"}
  dev -->|"no"| quiet["nothing"]
  dev -->|"yes"| desc["describe the problem"]
  desc --> kind{"which function?"}
  kind -->|"values"| val["shorthand, calc, currentColor, or a CSS unit"]
  kind -->|"dropped key"| motionKeyQ{"an animation or transition key?"}
  motionKeyQ -->|"yes"| motionOff["the entry is not on, and how to turn it on"]
  motionOff --> once
  motionKeyQ -->|"no"| drop["label, condition and state keys and evaluated media: no problem"]
  kind -->|"unheld state"| held["the state, and the events that would keep it"]
  held --> has
  kind -->|"option names"| opt["names outside serverTheme, theme, remBase, lengthKeys, animated, plugins"]
  kind -->|"motion"| motionNode["the text the entry gives, or that a function style starts an animation"]
  motionNode --> has
  val --> has{"a message?"}
  drop --> has
  opt --> has
  has -->|"no"| quiet
  has -->|"yes"| once{"text already warned?"}
  once -->|"yes"| quiet
  once -->|"no"| emit["console.warn with the package prefix"]
```

## The data

The set `warned` holds the full text of each message, with the component or sheet entry name in front when
known (`sheet entry "card": ...`, `css(): ...`). A dropped-key reason is one of: unsupported media part,
`React Native has no at-rules`, `no custom properties`, `no selectors`, and for a named-timeline key (`viewTimeline*`, `scrollTimeline*`, `timelineScope`) that named timelines run on the web only, with the hooks that React Native has. `timelineTrigger`, an attribute key (`&[data-on]`) and the `@supports not (timeline-trigger` block of `on('enter')` are not mistakes: React Native runs that trigger from the `native` part of its style. An animation or transition key has a
message of its own (`MOTION_OFF`): the animated entry is not on, and how to turn it on, with no hint about
the `web` part, since the key runs on React Native with the entry.

## What it guarantees

- A message is printed once for each distinct text, for the life of the program.
- Nothing is printed outside development; `process` may not exist, and then nothing is printed.
- `label`, a condition key, a known `state()` key, an attribute key and a media query that is evaluated are not mistakes and
  are never warned about. A selector key such as `&:active` still gets `React Native has no selectors`, as
  before the state keys; a `@state` key with an unknown name gets `React Native has no at-rules`.
- A key that is a media query with an unsupported part is warned about, with the `problem` from
  `mediaQuery.ts`.
- It never throws and never changes a style.

## Decisions

- Only strings are checked, and only the units that are CSS and not native: `em` where no length is taken (`takesEm` of `../native/em.ts`; where one is, the component reads it, and `warnAboutEmBase` and `warnAboutSheetEm` say when it cannot) and the viewport units get
  their own message, the other CSS units a general one.
- The shorthand test accepts two to four values that are lengths or `auto`.
- Warning once (not on every render) is in the code; the reason is not recorded.

## Limits

- A number under a wrong key, or a string under an unknown key, is not checked.
- The set of printed messages is never emptied.
- The message about an animation key names the import and the two calls that turn the entry on; it cannot
  tell whether the library is installed, so it says that the entry needs it.
