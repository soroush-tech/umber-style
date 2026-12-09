import { defineComponent, h, type PropType } from 'vue'
import { themeScript, type ThemeScriptOptions } from '@umber-style/core'

/**
 * Renders the inline script that puts the stored theme name on `<html>` before the first paint (see
 * `themeScript` of the core). Render it in the `<head>` of a server render. Its props are the options of
 * `themeScript`, and `nonce`, the nonce of the page's content security policy.
 */
export const ThemeScript = defineComponent({
  name: 'ThemeScript',
  props: {
    /** Every theme name the page can show. */
    names: { type: Array as PropType<ThemeScriptOptions['names']>, required: true },
    /** The name used when nothing valid is stored: one of `names`, or `'system'`. */
    defaultTheme: { type: String, required: true },
    /** The attribute of `<html>` that gets the name. Default `data-theme`. */
    attribute: { type: String, default: undefined },
    /** The `localStorage` key of the stored choice. Default `umber-theme`. */
    storageKey: { type: String, default: undefined },
    /** The names that `'system'` picks, for a light and for a dark preference. Default `light` and `dark`. */
    system: { type: Object as PropType<ThemeScriptOptions['system']>, default: undefined },
    /** The nonce of the request, when the policy allows scripts by nonce. */
    nonce: { type: String, default: undefined },
  },
  setup(props) {
    return () => {
      const { nonce, ...options } = props
      return h('script', { nonce, innerHTML: themeScript(options) })
    }
  },
})
