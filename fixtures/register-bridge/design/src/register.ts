// The registry of the design-system layer and what it derives from it, written as conditionals on its
// own `Register`: the layer never names the themes of an app.
import type { WebStyleObject } from '@umber-style/react'

/** The theme of the layer, for an app that registers no themes. */
export interface DesignTheme {
  palette: { primary: string; text: string }
}

/** The registry of the layer: its apps fill it with `themes`. */
export interface Register {}

type RegisteredComponents = Register extends { themes: infer T }
  ? T[keyof T] extends { components: infer C }
    ? C
    : never
  : never

/** The variants of a component that the registered themes add. */
export type VariantOf<Name extends string, Prop extends string = 'variant'> = [
  RegisteredComponents,
] extends [never]
  ? never
  : Name extends keyof RegisteredComponents
    ? RegisteredComponents[Name] extends { variants: ReadonlyArray<infer V> }
      ? V extends { props: { [P in Prop]: infer X } }
        ? string extends X
          ? never
          : X
        : never
      : never
    : never

/** The built-in variants of the button. */
export interface ButtonVariants {
  contained: true
  outlined: true
  text: true
}

/** A variant of the button: a built-in one or one that a registered theme adds. */
export type ButtonVariant = keyof ButtonVariants | VariantOf<'Button'>

/** The config of a component in a theme. */
export interface ComponentConfig {
  variants?: ReadonlyArray<{ props: Record<string, string>; style: WebStyleObject }>
}

/** Gives every theme the components, keeping their literals. */
export function defineThemes<
  const T extends Record<string, DesignTheme>,
  const C extends Record<string, ComponentConfig>,
>(themes: T, components: C): { [K in keyof T]: T[K] & { components: C } } {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(themes)) out[key] = { ...themes[key], components }
  return out as { [K in keyof T]: T[K] & { components: C } }
}

/**
 * The theme of the layer while no themes are registered, else nothing: an app's themes give `Theme`
 * their shape, and a second base of `Theme` with the same keys of other types would be an error.
 */
export type DesignFallback = Register extends { themes: unknown }
  ? Record<never, never>
  : DesignTheme
