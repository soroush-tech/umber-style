import type { Cache } from '../cacheTypes'

/** The plain fields of a cache: what reading one gives of a cache that takes no rule too. */
export type CacheFields = Pick<
  Cache,
  | 'prefix'
  | 'hasLayers'
  | 'nonce'
  | 'document'
  | 'layerOrder'
  | 'hasBaseClass'
  | 'hasDevChecks'
  | 'hasScope'
  | 'hasPruning'
  | 'fingerprint'
>

/**
 * A cache whose options differ from those that the server stamped on the page: it holds nothing and takes
 * nothing from the page, and each member that writes or reads a rule throws an `Error` with `message`. So a
 * cache that nothing uses costs no error, and one that is used says why at its first use.
 */
export function createRefusedCache(fields: CacheFields, message: string): Cache {
  const refuse = (): never => {
    throw new Error(message)
  }
  return {
    ...fields,
    registered: new Map(),
    usedVariables: new Set(),
    css: refuse,
    cssIn: refuse,
    cssWith: refuse,
    cssHeld: refuse,
    createEntry: refuse,
    findEntry: refuse,
    adoptEntry: refuse,
    insertOnce: refuse,
    getRules: refuse,
    markUsed: refuse,
    insertTheme: refuse,
    insertRoot: refuse,
    insertRootSet: refuse,
    insertThemeSet: refuse,
    registerThemeSet: refuse,
    registerProperties: refuse,
    registerValues: refuse,
    setKeyframesTheme: refuse,
    insertKeyframes: refuse,
    getAnimations: refuse,
    compileGlobal: refuse,
    insertGlobal: refuse,
    getFullRules: refuse,
    extract: refuse,
    extractPage: refuse,
    extractPageParts: refuse,
    withStyleOptions: refuse,
    setStyleMemo: refuse,
  }
}
