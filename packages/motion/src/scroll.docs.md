# Timelines

An animation can follow scroll instead of the clock, over an anonymous or a named timeline.

## API

| Name                                              | What it is                                              |
| ------------------------------------------------- | ------------------------------------------------------- |
| `scroll`, `view`                                  | The anonymous timelines of a scroller and of an element |
| `viewTimeline`, `scrollTimeline`, `timelineScope` | Named timelines, and the scope of their names           |

```text
scroll({ source?, axis? }?): string
view({ axis?, inset? }?): string
viewTimeline(name, { axis?, inset? }?): ViewTimelineStyle
scrollTimeline(name, { axis? }?): ScrollTimelineStyle
timelineScope(name, ...names): TimelineScopeStyle
```

`scroll()` and `view()` make the anonymous timelines `animation({ timeline })` takes. The defaults are left out of the text: `scroll()` is `scroll(nearest block)`, `view()` is `view(block auto)`.

- `source`: `'nearest'` (the default), `'root'` or `'self'`.
- `axis`: `'block'` (the default), `'inline'`, `'x'` or `'y'`.
- `inset`: CSS text. Default `auto`.
- `name`, `names`: dashed identifiers such as `--section`.

`scroll()` and `view()` return the text of a timeline and throw nothing. `viewTimeline`, `scrollTimeline` and `timelineScope` return a style, and throw a `TypeError` for a name that is not a dashed identifier: text such as `--a; color: red` is refused.

`view({ axis, inset })` follows how much of the element is visible in its scroller, and the `range` option of `animation()` picks the part of that timeline the animation plays over. A range end is `'normal'`, a percentage, or one of the six names (`cover`, `contain`, `entry`, `exit`, `entry-crossing`, `exit-crossing`) with a percentage. The range is written as the two longhands, `animation-range-start` and `animation-range-end`.

An element can run over a timeline that belongs to another element. `viewTimeline(name)` names the view timeline of its subject, `scrollTimeline(name)` names the scroll timeline of a scroller, and `timelineScope(...names)` goes on a common ancestor so that its descendants and their siblings can use the names.

Types: `AnimationRange`, `AnimationTimeline`, `RangeName`, `RangeValue`, `ScrollSource`, `ScrollTimelineStyle`, `TimelineAxis`, `TimelineName`, `TimelineScopeStyle`, `ViewTimelineStyle`.

## Examples

`scroll({ source, axis })` follows the scroll position of a scroller; this one is a bar that fills as the page scrolls:

```ts
const progressBar = animation({
  keyframes: fade,
  timeline: scroll({ source: 'root' }), // 'scroll(root)'; the timeline sets the pace
  fill: 'both',
})
```

A fade that plays while the element comes into view:

```ts
const reveal = animation({
  keyframes: fade,
  timeline: view(), // 'view()': the element's own visibility in its scroller
  range: { start: 'entry 0%', end: 'cover 40%' },
  fill: 'both',
})
```

### Named timelines and a parallax

A heading that moves with the scroll of a section it is not inside:

```ts
const section = {
  ...viewTimeline('--section'), // on the subject: { viewTimelineName: '--section' }
}
const page = { ...timelineScope('--section') } // on a common ancestor
// The heading is not inside the section, but its parallax follows the section's scroll.
const heading = animation({
  keyframes: fade,
  timeline: '--section',
  range: { start: 'cover 0%', end: 'cover 100%' },
  fill: 'both',
})
```

Spread `section` into the style of the section, `page` into the style of their common ancestor, and `heading` into the style of the heading: its parallax follows the section's scroll.

## Limits

- A bare range name (`cover`) is refused: write the percentage (`cover 0%`). The studio always writes it.
