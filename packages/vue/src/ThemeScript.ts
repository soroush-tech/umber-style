import { defineComponent, h, type PropType } from 'vue'
import { themeScript, type ThemeChoices, type ThemeScriptOptions } from '@umber-style/core'

/**
 * Renders the inline script that puts the stored theme name on `<html>` before the first paint (see
 * `themeScript` of the core). Render it in the `<head>` of a server render. Its props are the options of
 * `themeScript` (`choices` included), and `nonce`, the nonce of the page's content security policy.
 */
export const ThemeScript = defineComponent({
  name: 'ThemeScript',
  props: {
    /** Every theme name the page can show. */
    names: { type: Array as PropType<ThemeScriptOptions['names']>, required: true },
    /** The default of the provider: one of `names`, or `'system'`. Written when nothing valid is stored (`'system'` is left to the CSS). */
    defaultTheme: { type: String, default: undefined },
    /** The attribute of `<html>` that gets the name. Default `data-theme`. */
    attribute: { type: String, default: undefined },
    /** The `localStorage` key of the stored choice. Default `umber-theme`. */
    storageKey: { type: String, default: undefined },
    /** Turns on following the device: `true` for `light` and `dark`, or the two names. */
    system: {
      type: [Boolean, Object] as PropType<ThemeScriptOptions['system']>,
      default: undefined,
    },
    /** The theme choices that the server was given: the script then corrects a stale one. */
    choices: { type: Object as PropType<ThemeChoices>, default: undefined },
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
