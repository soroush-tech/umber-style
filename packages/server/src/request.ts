import { AsyncLocalStorage } from 'node:async_hooks'
import { readSharedState } from '@umber-style/core/internal'
import { setChoiceSource } from './choiceSource'
import { readThemeChoices, type ThemeChoices } from './cookie'

// The choices of each render that is under way, shared by every copy of the package.
const storage = readSharedState(
  'server.theme-choices-storage@1',
  () => new AsyncLocalStorage<ThemeChoices>()
)

/**
 * Runs `render` with the theme cookies of one request: the providers of the page that it renders read them
 * through `themeCookie()` of `configure`, also after an `await` and while a stream is written. Renders that
 * run at the same time each keep their own. `cookieHeader` is the `Cookie` header of the request. Returns
 * what `render` returns. Node only (`node:async_hooks`): import it in the module of the server.
 */
export function withThemeCookies<Result>(
  cookieHeader: string | undefined | null,
  render: () => Result
): Result {
  setChoiceSource(() => storage.getStore())
  return storage.run(readThemeChoices(cookieHeader), render)
}
