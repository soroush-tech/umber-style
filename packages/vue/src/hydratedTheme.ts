import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  provide,
  shallowRef,
  type ComputedRef,
  type EffectScope,
  type InjectionKey,
} from 'vue'
import type { ThemeScopeValue } from '@umber-style/core/internal'

/** What a provider gave below it when it hydrated: what the HTML of the server below it was made with. */
export interface RenderedTheme<T> {
  /** The real theme of the nearest provider. */
  readonly theme: T
  /** The themes of the nested providers down to it, merged. */
  readonly nested: T | undefined
  /** The wrapper of the nearest nested provider, or null under the outermost one. */
  readonly wrapper: ThemeScopeValue | null
}

/** Whether the component in `setup` is hydrating a server's markup: Vue has given it the element already. */
function isHydrating(): boolean {
  return Boolean(getCurrentInstance()?.vnode.el)
}

/**
 * Provides what `read` gives for the components that hydrate below, where the theme can differ by then:
 * under a switch (`hasSwitch`, or one above). Only a provider that hydrates has such components.
 */
export function provideRenderedTheme<T>(
  key: InjectionKey<RenderedTheme<T>>,
  hasSwitch: boolean,
  read: () => RenderedTheme<T>
): void {
  if (hasSwitch && isHydrating()) provide(key, read())
}

/**
 * `live`, but in a component that hydrates below `rendered` the part of it that the server rendered, until
 * the component is mounted. The second render it then needs, where the two differ, is before the paint.
 */
export function holdRenderedTheme<T, Part extends keyof RenderedTheme<T>>(
  live: ComputedRef<RenderedTheme<T>[Part]> | null,
  rendered: RenderedTheme<T> | undefined,
  part: Part
): ComputedRef<RenderedTheme<T>[Part]> | null {
  // Outside `setup` (in a render function) there is no hook to register: the current scope is not the component's.
  if (live === null || rendered === undefined || !isHydrating()) return live
  const instance = getCurrentInstance() as unknown as { readonly scope: EffectScope }
  if (getCurrentScope() !== instance.scope) return live
  const isMounted = shallowRef(false)
  onMounted(() => {
    isMounted.value = true
  })
  return computed(() => (isMounted.value ? live.value : rendered[part]))
}
