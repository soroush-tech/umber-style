import type { ModuleOptions } from '../src/index'

// What an app gets from the types that Nuxt generates for the modules of its config.
declare module 'nuxt/schema' {
  interface NuxtConfig {
    umber?: ModuleOptions
  }
}
