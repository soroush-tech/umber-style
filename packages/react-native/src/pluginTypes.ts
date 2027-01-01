import type { NativeStyleObject } from './native'

/** The direction of a layout: what `DirectionContext` holds. */
export type NativeDirection = 'ltr' | 'rtl'

/** What a plugin is told about the render it works for. */
export interface NativePluginContext {
  /** The direction of the nearest `Direction` above the component; that of the app where there is none. */
  readonly dir: NativeDirection
  /** Whether the platform swaps `left` and `right` of `textAlign` itself under rtl, as for a `Text`; false for a `TextInput` only. */
  readonly isAlignMirrored: boolean
}

/**
 * The binding's view of a plugin of the default style (`configure({ plugins })`): a plugin that has `native`
 * is run over each native style a styled component or `useStyle` resolves, and the binding knows nothing of
 * what it does. A plugin of the web (a `CachePlugin`) may carry it too, so that one object serves both.
 */
export interface NativePlugin {
  /** The name of the plugin: part of the stamp of the options that `configure` compares when it is called again. */
  readonly name: string
  /** The style for the context: the same object when it changes nothing. A plain function, run for each distinct style and context. */
  native?(style: NativeStyleObject, context: NativePluginContext): NativeStyleObject
  /**
   * The same for an object of the `style` prop and for a step of an animation, which `native` is not given: what
   * it changes is a key or a `dir()` value, and a style it made before, which comes back here through a component of an app, stays as it is.
   */
  nativeSides?(style: NativeStyleObject, context: NativePluginContext): NativeStyleObject
}
