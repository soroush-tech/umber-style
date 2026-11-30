/** The legacy members of the options that give the engine, described apart from `TokenOptions` so that reading them names no deprecated member. */
type LegacyTokenOptions = { readonly rawKeys?: readonly string[] }

/** The top-level keys that stay real values (`asIs`), as the options give them: the one place `rawKeys` is read. */
export function readAsIsKeys(options: object): readonly string[] | undefined {
  return (options as LegacyTokenOptions).rawKeys
}

/** The legacy members of the options that carry `keys` as `rawKeys`, to spread into options that are passed on. */
export function toLegacyKeys(keys: readonly string[] | undefined): LegacyTokenOptions {
  return { rawKeys: keys }
}
