# internal.ts

## What it does

The entry `@umber-style/core/internal`. It re-exports what the bindings (React client and server builds,
React Native, Vue) and the other packages of the family (`css`, `cache`, `server`) need from the engine
and an app never does:

- the parts of `css()` and `styled` of a web binding (`./engine/css.ts`, `./engine/tagShorthands.ts`, `./sheet/templateStyle.ts`),
  the sheet entries as a binding makes and flattens them (`./sheet/sheetEntry.ts`), the handles of a sheet made
  from a function of the theme (`./sheet/themedEntry.ts`: `createThemedSheet`, `readThemedSource` and
  `rejectThemedEntries`, with the types `ThemedSheetOptions` and `ThemedSource`), and the lazy records of the default style (`./engine/lazyRecord.ts`);
- the program's configuration: `createConfiguration`, `isSameConfiguration`, `pickServerTheme` and
  `readConfigurationOptions` (`./engine/configuration.ts`), which the default styles of every binding use
  (the last is a plain read of the options for code with no hook, such as the arithmetic helpers of React Native), and
  `readConfigurationUse`, the record that `rem()` of React Native keeps its first base in; `resetConfiguration` is not here:
  it is the `/testing` entry's (`testing.md`);
- the providers: the theme a provider adds and the theme below it (`./theme/themeInput.ts`, with
  `EMPTY_THEME`), the names and rules of the theme classes a provider writes itself (`./theme/theme.ts`), and the
  pieces of theme conditions (`./style/scope.ts`, with the type `Condition`);
- `useStyleValue`: making, declaring and writing a live value (`./theme/liveValue.ts`, with the type
  `LiveRule`);
- server rendering and the page: the selector of the style elements (`./cache/sheets.ts`), the cache of a prefix
  in a document (`./cache/cacheRegistry.ts`), the nonce attribute, the nonce source as read back and the page's
  nonce (`./server/extractStyles.ts`, `./server/nonceSource.ts`, `./theme/documentNonce.ts`), and the marker of a `Global`
  (`./server/scanHtml.ts`), and the root a server render records in its context (`./server/renderContext.ts`: `recordRenderedRoot`);
- what a provider needs of the theme choices of a request: `readGivenChoice`, `toChoiceKey`, `setPageChoiceSource` (for `@umber-style/next`),
  `readChoiceEntries` and `readRecordedChoices` (`./theme/themeChoices.ts`, #330), and `hasChoiceReader` and
  `readRenderChoices` (`./theme/choiceListeners.ts`, #436),
- what a theme switch that follows the device needs in every binding: `SYSTEM_THEME` (`./theme/themeScript.ts`),
  `readImplicitDefault` (`./theme/themeSet.ts`) and, on the web, `readDeviceDark` and `watchDeviceScheme`
  (`./theme/deviceScheme.ts`);
- `isMarkedValue` (`./style/markedValue.ts`), which React Native reads a `dir()` value with;
- `orderBreakpoints` (`./style/breakpointOrder.ts`), the order of the width blocks of a style, which React Native applies to its media keys as the web compiler does;
- what React Native shares: `toRgba` and `assertAlphaInput` (`./style/alpha.ts`), `readKeyframesSteps`
  (`./sheet/keyframes.ts`), and its development checks, `createThemeGuard` (`./dev/referenceKeys.ts`) and
  `callCheckedStyle` (`./sheet/styleBase.ts`);
- what the React and React Native bindings share for class components: `createComponentWrappers`, which
  makes `withTheme` and `withStyle` with the `createElement` a binding gives it, and the types
  `ComponentWrapperOptions`, `PropsTaking` and `WrapperOwnStatics` (`./engine/createComponentWrappers.ts`);
- what the default style of every binding shares for its configuration and its stand-ins: `createConfiguration`
  (the rule for a second `configure`), `isSameConfiguration`, `pickServerTheme` (`./engine/configuration.ts`),
  `createLazyFunction`, `createLazyStyled`, `defineLazyStatics` and `createDeferredThemedSheet`
  (`./engine/lazyComponent.ts`);
- what the default styles and the web styles of the bindings share (#51): `createDeferredStyle` and
  `createConfiguredEngine` (`./engine/deferredStyle.ts`), `prepareStyled`, `forwardProps`, `addTarget` and
  `isStyledTag` (`./engine/styledParts.ts`), `insertGlobalSets`, `createStyleEngine`, `createSheetCreator`,
  `applyEntries` and `createScopeClassName` (`./engine/styleParts.ts`), `readThemeOrEmpty`
  (`./theme/themeInput.ts`), `isPlainObject` (`./theme/isPlainObject.ts`), and the types `ThemeScopeValue`,
  `MediaQueryOptions`, `StyledMarks`, `StyledPartsOptions` and `ConfiguredOptions`;
- what the browser needs to read the `$modes` of a theme that crossed as plain data, and to send them with the
  token options: `readThemeModes` (`./theme/tokenMode.ts`);
- the types that React Native shares with the declarations of `umber-style` (#278): `NativeSheetMark`,
  `NativeSheetEntry`, `StateProps` and `AnimatedDriver` (`./style/sharedStyle.ts`), so those declarations
  never load `@umber-style/react-native`. The binding re-exports the first three and fills the driver of
  `AnimatedDriver` with its own (#290);
- what a tool that reads the definition of a component needs: `readStyledDefinition` with the type
  `StyledDefinition` (`./engine/lazyComponent.ts`), and `splitLeading` (`./sheet/styleBase.ts`);
- `readSharedState` (`./state/sharedState.ts`) and `hashString` (`./text/hash.ts`).

## Why it exists

These names were in the main entry, which is the public surface of the package, re-exported whole by
the umbrella `umber-style`, and listed name by name in `docs/plain-javascript.md`. Helpers for the
bindings do not belong in what an app reads. A second entry keeps them importable across packages
without presenting them as API. 0.7.0 moved the first three here (#69); 0.8.0 moved the rest (#79).

## What it does not promise

Nothing between releases: a name here may change shape or go in any version, a patch included. The
umbrella `umber-style` does not re-export this entry, and `index.ts` does not export these names
(`internal.test.ts` checks that the two entries share none).

## What is here and is used by nothing

Some names are here because they are the pieces of a part that moved, not because a package imports
them: `createThemeClass`, `getBoundaryClass`, `getSchemeClass`, `createScopeRule`,
`createNoSchemeGuard`, `isTemplateStrings` and `readEntrySource` have no importer outside the core.

## One copy

The build has two entries over one set of modules (`tsdown.config.ts`), so the bundler puts the shared
modules in a common chunk and both entries import it: no module state is duplicated.

## The logic

```mermaid
flowchart LR
  styledParts["./engine/css.ts, ./engine/tagShorthands.ts, ./sheet/templateStyle.ts, ./sheet/sheetEntry.ts, ./sheet/themedEntry.ts, ./engine/lazyRecord.ts"] --> entry["internal.ts"]
  providers["./theme/themeInput.ts, ./theme/theme.ts, ./style/scope.ts"] --> entry
  live["./theme/liveValue.ts: create, declare, write"] --> entry
  page["sheets.ts, ./cache/cacheRegistry.ts, ./server/extractStyles.ts, ./server/nonceSource.ts, ./theme/documentNonce.ts, ./server/scanHtml.ts"] --> entry
  native["./style/alpha.ts, ./sheet/keyframes.ts, ./dev/referenceKeys.ts, ./sheet/styleBase.ts"] --> entry
  wrappers["./engine/createComponentWrappers.ts: withTheme, withStyle"] --> entry
  shared["./state/sharedState.ts, ./text/hash.ts"] --> entry
  entry --> bindings["react, react-native, vue"]
  entry --> family["css, cache, server"]
  entry -. "not re-exported" .-> umbrella["umber-style"]
```
