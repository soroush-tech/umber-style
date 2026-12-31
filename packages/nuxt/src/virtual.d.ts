// The modules that the build of an app gives the files of `runtime`: the module makes each of them.

/** The set-up file of the app, the option `setup`. */
declare module '#umber/setup' {}

/** The option `themeScript` of the app. */
declare module '#build/umber-options.mjs' {
  export const themeScript: import('@umber-style/core').ThemeScriptOptions
}

/** What `leaveOut` takes, from the build for the browser. */
declare module 'virtual:umber-nuxt/left-out' {
  export const styles: import('@umber-style/vite-vue/runtime').CompiledStyles
  export const files: readonly string[]
}
