import { readSharedState } from '@umber-style/core/internal'
import type { ThemeChoices } from '@umber-style/core'

// One source for every copy of the package: the copy that registers it and the copy of the plugin may be two.
const shared = readSharedState('server.theme-choice-source@1', () => ({
  read: undefined as (() => ThemeChoices | undefined) | undefined,
}))

/**
 * Says where `themeCookie` finds the choices of the render: `withThemeCookies` on a server, the Nuxt module
 * on both sides. Without one, the plugin reads them from `<html>` in a browser and has none on a server.
 */
export function setChoiceSource(read: (() => ThemeChoices | undefined) | undefined): void {
  shared.read = read
}

/** The source that `setChoiceSource` was given, or undefined. */
export const readChoiceSource = () => shared.read
