import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { PAGE_SWITCH_KEY, themeSwitch } from '@umber-style/core/internal'

/** The names of `themes`, the object that a provider was given as `themes`. */
export type SwitchThemeName<Themes> = keyof Themes & string

/** What `useSwitchTheme` returns: a ref of the chosen name, and the function that chooses another. */
export type SwitchThemeResult<Themes> = readonly [
  name: Readonly<Ref<SwitchThemeName<Themes> | undefined>>,
  setTheme: (name: SwitchThemeName<Themes>) => void,
]

/**
 * The switch of a theme set: a ref of the name that is chosen, and `setTheme` to choose another. With a
 * `switchKey` it is the switch of the nested provider that was given that key; with none, the switch of the
 * page (the outermost provider that has `themes`). `Themes` (`useSwitchTheme<typeof themes>(key)`) is type
 * only: it limits the names; without it any string is taken, and a name that the provider does not have is a
 * warning in development and is ignored.
 *
 * The ref is undefined on a server and until the component is mounted; after it the store holds the name
 * that the script put on the element before the first paint. `setTheme` stores the choice in
 * `localStorage` (when it can) and the provider writes the attribute: no styled component renders again.
 * Under a controlled provider (given `theme`) the ref is the `theme` prop (it follows the prop when it changes), and `setTheme` stores the choice
 * but does not change the shown name.
 * Call it in `setup`.
 */
export function useSwitchTheme<Themes extends object = Record<string, unknown>>(
  switchKey: string = PAGE_SWITCH_KEY
): SwitchThemeResult<Themes> {
  const name = ref<string | undefined>(undefined)
  onMounted(() => {
    name.value = themeSwitch.read(switchKey)
    const unsubscribe = themeSwitch.subscribe(switchKey, () => {
      name.value = themeSwitch.read(switchKey)
    })
    onBeforeUnmount(unsubscribe)
  })
  const setTheme = (next: string) => themeSwitch.set(switchKey, next)
  return [name, setTheme] as unknown as SwitchThemeResult<Themes>
}
