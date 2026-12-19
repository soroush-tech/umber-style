import type { TokenOptions } from './tokens'

/** The legacy members of the options that give the engine, described apart from `TokenOptions` so that reading them names no deprecated member. */
type LegacyTokenOptions = { readonly rawKeys?: readonly string[] }

/** The deprecated unit keys of the options, described apart from `TokenOptions` for the same reason. */
type LegacyUnitKeys = {
  readonly lengthKeys?: readonly string[]
  readonly timeKeys?: readonly string[]
}

/** The `lengthKeys` and `timeKeys` the options give: the one place they are read, until 0.19 removes them. */
export function readUnitKeys(options: object): LegacyUnitKeys {
  const { lengthKeys, timeKeys } = options as LegacyUnitKeys
  return { lengthKeys, timeKeys }
}

/** The top-level keys that stay real values (`asIs`), as the options give them: the one place `rawKeys` is read. */
export function readAsIsKeys(options: object): readonly string[] | undefined {
  return (options as LegacyTokenOptions).rawKeys
}

/** The legacy members of the options that carry `keys` as `rawKeys`, to spread into options that are passed on. */
export function toLegacyKeys(keys: readonly string[] | undefined): LegacyTokenOptions {
  return { rawKeys: keys }
}

/** Whether two sets of token options are the same objects, as the engines of one family pass them on. */
export function isSameTokenOptions(first: TokenOptions, second: TokenOptions): boolean {
  const firstUnits = readUnitKeys(first)
  const secondUnits = readUnitKeys(second)
  return (
    first.prefix === second.prefix &&
    readAsIsKeys(first) === readAsIsKeys(second) &&
    firstUnits.lengthKeys === secondUnits.lengthKeys &&
    firstUnits.timeKeys === secondUnits.timeKeys &&
    first.modes === second.modes &&
    first.registered === second.registered
  )
}
