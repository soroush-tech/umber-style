import { onBeforeUnmount, onMounted, ref, shallowRef, type Ref } from 'vue'
import { PAGE_SWITCH_KEY, themeSwitch } from '@umber-style/core/internal'
import { injectGivenName } from './themeChoices'

/** The names of `themes`, the object that a provider was given as `themes`. */
export type SwitchThemeName<Themes> = keyof Themes & string

/** What `useSwitchTheme` returns: a ref of the chosen name (`'system'` while the switch follows the device), and the function that chooses another. */
export type SwitchThemeResult<Themes> = readonly [
  name: Readonly<Ref<SwitchThemeName<Themes> | 'system' | undefined>>,
  setTheme: (name: SwitchThemeName<Themes> | 'system') => void,
]

/** What `useSelectTheme` returns: what `useSwitchTheme` does, and a ref of the names to choose from. */
export type SelectThemeResult<Themes> = readonly [
  current: Readonly<Ref<SwitchThemeName<Themes> | 'system' | undefined>>,
  setTheme: (name: SwitchThemeName<Themes> | 'system') => void,
  themes: Readonly<Ref<readonly (SwitchThemeName<Themes> | 'system')[]>>,
]

/** Calls `read` once the component is mounted and on each change of the switch `switchKey`, until it unmounts. Call it in `setup`. */
function followSwitch(switchKey: string, read: () => void): void {
  onMounted(() => {
    read()
    onBeforeUnmount(themeSwitch.subscribe(switchKey, read))
  })
}

/**
 * The switch of a theme set: a ref of the name that is chosen, and `setTheme` to choose another. With a
 * `switchKey` it is the switch of the nested provider that was given that key; with none, the switch of the
 * page (the outermost provider that has `themes`). `Themes` (`useSwitchTheme<typeof themes>(key)`) is type
 * only: it limits the names; without it any string is taken, and a name that the provider does not have is a
 * warning in development and is ignored.
 *
 * The ref is undefined on a server and until the component is mounted, unless the provider of the switch
 * above has a choice of the request for it (a plugin
 * such as `themeCookie()`); after it the store holds the stored
 * choice. While nothing is chosen it is the default's name (`'system'` for a switch that follows the device
 * by default). `setTheme` stores the choice in `localStorage` (when it can) and the provider writes the
 * attribute: no styled component renders again. `setTheme('system')` removes the stored choice and the
 * attribute. Under a controlled provider (given `theme`) the ref is the `theme` prop (it follows the prop when
 * it changes), and `setTheme` stores the choice but does not change the shown name.
 * Call it in `setup`.
 */
export function useSwitchTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SwitchThemeResult<Themes> {
  const name = ref(injectGivenName(switchKey))
  followSwitch(switchKey, () => {
    name.value = themeSwitch.read(switchKey)
  })
  const setTheme = (next: string) => themeSwitch.set(switchKey, next)
  return [name, setTheme] as unknown as SwitchThemeResult<Themes>
}

/**
 * `useSwitchTheme` for a picker: `[current, setTheme, themes]`, where `themes` is a ref of the names of the
 * switch, and `'system'` last when it can follow the device. On a server and until the component is mounted
 * `themes` is empty, and `current` is what `useSwitchTheme` gives there. Call it in `setup`.
 */
export function useSelectTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SelectThemeResult<Themes> {
  const [current, setTheme] = useSwitchTheme<Themes>(switchKey)
  const themes = shallowRef<readonly string[]>([])
  followSwitch(switchKey, () => {
    themes.value = themeSwitch.readNames(switchKey)
  })
  return [current, setTheme, themes] as unknown as SelectThemeResult<Themes>
}
