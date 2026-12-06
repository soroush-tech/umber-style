import type { BindingOptions, CachePlugin, StylerOptions } from '@umber-style/core'
import type { Theme } from './themeTypes'

/** What only the client build of the React binding takes: it can render the style of its classes on a server. */
export interface ServerStyleOptions {
  /**
   * Whether, where there is no `document` (the server render of a client component), a styled element and a
   * theme provider render the `<style href precedence>` elements of their classes, as the server components
   * build does. React moves them to the head and renders each `href` once, so the first HTML of a page
   * is styled whichever build rendered a component. In the browser the client build inserts into its sheet
   * and renders none, whatever this is. Default true. Set it to false when a classic server render
   * puts the CSS of the page into one style element of its own (`extractPageStyles`, `createStyleTag`).
   */
  hasServerStyleElements?: boolean
}

/** The options of `createStyle(theme, options)`: those of the engine it makes, or the engine to use, and the server options. */
export interface StyleOptions<T = never> extends BindingOptions<T>, ServerStyleOptions {}

/**
 * The options of `configure()`: those of `StyleOptions` for the engine of the default style, and the
 * theme of anything with no provider. Call it once for the program, in a `setup` module that runs on the
 * server and in the browser; the options are shared by every build and binding. A second call with the
 * same options does nothing; with other options it replaces the first ones with a warning in development,
 * throws in tests, and anywhere else the first call wins.
 */
export interface DefaultStyleOptions extends BindingOptions<Theme>, ServerStyleOptions {
  /**
   * The theme of anything with no provider above it, on the server and in the browser: server components
   * (`useTheme()`, `withTheme` and the function styles of the server build), client code with no
   * provider, and the base theme of the engine (`getEngine().givenTheme`). A `ThemeProvider` above gives
   * its own theme to what is below it. When `theme` is given too, `serverTheme` wins, with a warning in
   * development.
   */
  serverTheme?: Theme
  /**
   * The base theme, for an app that has no provider at all.
   * @deprecated The same as `serverTheme`, which is its name now.
   */
  theme?: Theme
  /**
   * What each declaration of the default style goes through before it is written, in order: in the cache it
   * makes, a cache it is given and the cache of a `CacheProvider`, in client and server components. A plugin
   * keeps a declaration, changes it, replaces it with several, or puts them under a condition of the rule's
   * selector (`rtl()` of `@umber-style/rtl`). Set only here; their names are part of the stamp of the cache
   * that the default style makes. Default none: the output is the same as without the option.
   */
  plugins?: readonly CachePlugin[]
}

/**
 * The options of `styled(tag, options)`: the label of the class, which props reach the element, and a class
 * of your own. `_Props`, the props of the tag, changes nothing: it lets a wrapper of `styled` write
 * `StyledOptions<ComponentProps<C>>` next to `FilteringStyledOptions<ComponentProps<C>, Forwarded>`. `In` is the
 * parameter of `mapProps`, which `styled(tag, options)` captures to check it against the component's props; where
 * nothing is captured, `mapProps` takes any function of any props.
 */
export interface StyledOptions<_Props = unknown, In = never> extends StylerOptions {
  /**
   * Whether a prop is forwarded to the element or component that is rendered. It replaces the default,
   * which forwards to a string tag the attributes of HTML and SVG (by their React names), `data-*`,
   * `aria-*`, event handlers and React's own props, and every prop to a custom element (a tag with a
   * hyphen) and to a component. `theme`, `className` and `style` are the component's own and are never
   * forwarded, and so is `as` where it replaces what is rendered: `as` always replaces a string tag, and
   * replaces a component that is not made by `styled` only when this filter returns false for `as`;
   * without such a filter that component is rendered, and is given `as` as a prop.
   */
  shouldForwardProp?: (prop: string) => boolean
  /**
   * A class name of your own that the element always has, after the engine's classes: a stable name
   * that a parent's selector or a test can find. It is not a style and has no rule. A component that
   * wraps this one keeps it, and adds its own.
   */
  target?: string
  /**
   * Called once per render, before anything else in the component, with the props it received; what it
   * returns is the props the component uses from then on: for its function styles, `style`, `className`,
   * `as`, the filter and the element. It is pure and calls no hook (the server components build has
   * none), and it returns what it does not change, `ref` and `children` included. Annotate the
   * parameter with the component's props: the factory checks that the props of the component fit it. The
   * result is checked only where it is annotated with the props it gives. `styled(X)` keeps the `mapProps`
   * of `X` and runs its own first, then `X`'s.
   */
  mapProps?: (props: In) => object
}

/**
 * `StyledOptions` whose `shouldForwardProp` is a type guard: the props of the tag that a styled component
 * then takes are only the ones it names, `Forwarded`.
 */
export interface FilteringStyledOptions<
  Props = Record<string, unknown>,
  Forwarded extends keyof Props & string = keyof Props & string,
  In = never,
> extends StyledOptions<Props, In> {
  /** A type guard of the props that are forwarded: the component takes only the props of the tag that it names. */
  shouldForwardProp?: (prop: string) => prop is Forwarded
}
