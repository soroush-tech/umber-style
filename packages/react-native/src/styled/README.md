# styled/

The `styled` factory and the step that turns a style into the one the platform takes: keys picked, conditions matched, values converted. Imports `native`, `state`, `theme` and `window`.

`index.ts` re-exports the names that other folders use. Each file has its sidecar `.md` and its tests beside it.

| File                  | What it is for                                                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `styled.ts`           | `createStyled`: the component factory, its states, media keys and pressable handling.                                                          |
| `styleMemo.ts`        | The call of a component's function styles, their input memo (`inputMemo` / `hasInputMemo`) and the watch for a component made again and again. |
| `textScope.ts`        | The private text scope: the colour and font of a styled container, read by a styled `Text`.                                                    |
| `flatStyled.ts`       | The parts a styled component is made of, so a wrapper is one component, and the rule of `as`.                                                  |
| `liveStyle.ts`        | `useStyleValue` over a shared value, and the walk that finds one in a `style` prop.                                                            |
| `nativePlugins.ts`    | Runs the native plugins (`native(style, { dir })`) over resolved styles, keeping what they made.                                               |
| `Direction.ts`        | `Direction`: a `View` with the style of a direction, which provides the context below.                                                         |
| `DirectionContext.ts` | The direction of the nearest `Direction`, a style input of the binding; internal.                                                              |
| `toNativeStyle.ts`    | Turns one style object into the platform's style for the current theme, window and state.                                                      |
