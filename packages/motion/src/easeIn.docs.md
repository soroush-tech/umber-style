# Easing presets

The easings that the design studio offers by name, as values.

## API

| Name                                                                                                                                                                                               | What it is                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `easeIn`, `easeOut`, `easeInOut`, `easeInBack`, `easeOutBack`, `easeInOutBack`                                                                                                                     | The studio's named curves                                  |
| `sineIn`, `sineOut`, `sineInOut`, `sineOutIn`, `quadIn`, `quadOut`, `quadInOut`, `quadOutIn`, `cubicIn`, `cubicOut`, `cubicInOut`, `cubicOutIn`                                                    | Seven families, each with `In`, `Out`, `InOut` and `OutIn` |
| `quartIn`, `quartOut`, `quartInOut`, `quartOutIn`, `quintIn`, `quintOut`, `quintInOut`, `quintOutIn`, `expoIn`, `expoOut`, `expoInOut`, `expoOutIn`, `circIn`, `circOut`, `circInOut`, `circOutIn` | The same families                                          |
| `springs`, `bounces`, `wiggles`, `overshoots`                                                                                                                                                      | Frozen groups of the physics presets                       |

The easings the design studio offers by name are values here, and each is the same text the studio writes: `easeIn`, `easeOut`, `easeInOut`, the three `back` ones (`easeInBack`, `easeOutBack`, `easeInOutBack`), and seven families (`sine`, `quad`, `cubic`, `quart`, `quint`, `expo`, `circ`) each with `In`, `Out`, `InOut` and `OutIn` (`sineIn`, ..., `circOutIn`). The physics presets are frozen groups: `springs` (`slow`, `gentle`, `quick`, `bouncy`, `heavy`, `drop`, `glide`, `snap`, `lazy`, `elastic`), `bounces`, `wiggles` and `overshoots`. A ramp is sampled the first time it is read, so importing the package costs nothing for the ones an app never uses.

They are values, not functions: each is a CSS string (a group holds CSS strings by name), so there are no parameters or options, and reading one throws nothing.

## Examples

A named curve, one of a family and two physics presets, each used as a value:

```ts
const presets = [
  easeOut, // 'cubic-bezier(0, 0, 0.58, 1)'
  quadIn, // one of the seven families: sine, quad, cubic, quart, quint, expo, circ
  springs.gentle, // a frozen group by kind: springs, bounces, wiggles, overshoots
  bounces.firm,
]
```
