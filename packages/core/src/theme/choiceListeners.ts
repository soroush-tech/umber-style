import { isDevelopment } from '../dev'
import { readSharedState } from '../state'

/** A plugin of `configure`, as far as a theme switch reads it (`CachePlugin.takeThemeChoice`). */
export interface ThemeChoiceTaker {
  readonly name: string
  takeThemeChoice?(storageKey: string, name: string | undefined): void
  readThemeChoices?(): Readonly<Record<string, string>> | undefined
}

// The plugins of `configure` that take theme choices, shared by every copy of the core: the copy that
// configures and the copy that made the store of the switches may be two.
const shared = readSharedState('core.theme-choice@1', () => ({
  takers: [] as readonly ThemeChoiceTaker[],
}))

// The plugins that give the choices of a render, shared in the same way.
const sources = readSharedState('core.theme-choice-reader@1', () => ({
  readers: [] as readonly ThemeChoiceTaker[],
}))

/** Keeps the plugins among `plugins` that take or give theme choices, in place of those kept before. */
export function setChoiceTakers(plugins: readonly ThemeChoiceTaker[] = []): void {
  shared.takers = plugins.filter((plugin) => plugin.takeThemeChoice !== undefined)
  sources.readers = plugins.filter((plugin) => plugin.readThemeChoices !== undefined)
}

/** Whether a plugin of `configure` gives the theme choices of a render (`readThemeChoices`). */
export const hasChoiceReader = (): boolean => sources.readers.length > 0

/** The theme choices of the page being rendered, from the first plugin that has them; else undefined. */
export function readRenderChoices(): Readonly<Record<string, string>> | undefined {
  for (const reader of sources.readers) {
    const choices = reader.readThemeChoices?.()
    if (choices !== undefined) return choices
  }
  return undefined
}

/**
 * Tells each plugin that the choice stored under `storageKey` is now `name`, or that there is none. A plugin
 * that throws stops neither the switch nor the plugins after it; development warns.
 */
export function tellChoice(storageKey: string, name: string | undefined): void {
  for (const taker of shared.takers) {
    try {
      taker.takeThemeChoice?.(storageKey, name)
    } catch (error) {
      if (isDevelopment()) {
        console.warn(
          `[umber-style] The plugin "${taker.name}" threw in takeThemeChoice; the theme was switched all the same.`,
          error
        )
      }
    }
  }
}
