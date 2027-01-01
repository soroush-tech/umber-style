import { createElement, type ReactElement } from 'react'
import { themeScript, type ThemeScriptOptions } from '@umber-style/core'

/** The props of `ThemeScript`: the options of `themeScript`, and the nonce of the page's content security policy. */
export interface ThemeScriptProps extends ThemeScriptOptions {
  /** The nonce of the request, when the policy allows scripts by nonce. */
  readonly nonce?: string
}

/**
 * Renders the inline script that puts the stored theme name on `<html>` before the first paint (see
 * `themeScript` of the core). Render it in the `<head>` of a server render; it has no hook and no context,
 * so a server component can render it. A client-side render of it does not run it.
 */
export function ThemeScript({ nonce, ...options }: ThemeScriptProps): ReactElement {
  return createElement('script', {
    nonce,
    dangerouslySetInnerHTML: { __html: themeScript(options) },
  })
}
