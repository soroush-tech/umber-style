# styled/

The `styled` factory and the step that turns a style into the one the platform takes: keys picked, conditions matched, values converted. Imports `native`, `state`, `theme` and `window`.

`index.ts` re-exports the names that other folders use. Each file has its sidecar `.md` and its tests beside it.

| File                  | What it is for                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `styled.ts`           | `createStyled`: the component factory, its states, media keys and pressable handling.            |
| `styleMemo.ts`        | The call of a component's function styles, their input memo (`inputMemo` / `hasInputMemo`).      |
| `textScope.ts`        | The private text scope: the colour and font of a styled container, read by a styled `Text`.      |
| `elementEms.ts`       | The lengths in `em` of one element as points, against its font size or the one above.            |
| `flatStyled.ts`       | The parts a styled component is made of, so a wrapper is one component, and the rule of `as`.    |
| `liveStyle.ts`        | `useStyleValue` over a shared value, and the walk that finds one in a `style` prop.              |
| `nativePlugins.ts`    | Runs the native plugins (`native(style, { dir })`) over resolved styles, keeping what they made. |
| `readHandler.ts`      | The handler of a marked value that resolves it on this platform.                                 |
| `writtenSides.ts`     | The side a style wrote, so that a later style replaces it after the plugins renamed it.          |
| `Direction.ts`        | `Direction`: a `View` with the style of a direction, which provides the context below.           |
| `DirectionContext.ts` | The direction of the nearest `Direction`, a style input of the binding; internal.                |
| `instanceForm.ts`     | The form of one instance, plain or animated, and the press an animated one keeps.                |
| `ownStyles.ts`        | The styles of a component for a render: registered, resolved, and in the order of the web.       |
| `styleProp.ts`        | The `style` prop of a render: its states, media and condition keys, and those of its entries.    |
| `webOrder.ts`         | The order of the web for the styles of a list: states, conditions, media blocks.                 |
| `entryParts.ts`       | What a sheet entry keeps to be resolved again in a `style` prop, and the cache of resolved ones. |
| `registerStyles.ts`   | Registers object styles with the platform; keeps motion keys and `em` out of it.                 |
| `toNativeStyle.ts`    | Turns one style object into the platform's style for the current theme, window and state.        |
