import type { ModuleOptions } from './index'

// Stands for `@nuxt/kit`, and for the parts of a Nuxt that the set-up of the module reads and writes.

export const kit = {
  addImports: vi.fn(),
  addPlugin: vi.fn(),
  addTemplate: vi.fn<(template: { filename: string; getContents: () => string }) => void>(),
  addVitePlugin: vi.fn<(plugin: { name: string }) => void>(),
  createResolver: vi.fn(() => ({ resolve: (path: string) => `/module/${path}` })),
  defineNuxtModule: <T>(definition: T): T => definition,
  resolvePath: vi.fn<(path: string) => Promise<string>>(),
  useLogger: vi.fn(),
}

/** What `defineNuxtModule` got: the mock hands the definition back as it is. */
export interface Definition {
  meta: object
  defaults: ModuleOptions
  setup(options: ModuleOptions, nuxt: unknown): Promise<void>
}

export function createNuxt({ isStreaming = false, inlineStyles = true as boolean } = {}) {
  const hooks: (() => void)[] = []
  return {
    options: {
      alias: {} as Record<string, string>,
      build: { transpile: [] as string[] },
      experimental: { ssrStreaming: { enabled: isStreaming } },
      features: { inlineStyles },
    },
    hook: (_name: 'modules:done', run: () => void) => hooks.push(run),
    finishModules: () => hooks.forEach((run) => run()),
  }
}
