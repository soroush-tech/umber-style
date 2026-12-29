import { preinit } from 'react-dom'
import { App } from './App'

/**
 * The whole document, as React streams it. React writes the style sheets and the style elements that have a
 * precedence in the order it first meets the precedences, so the CSS files of the build are given to `preinit`
 * before the first component of the engine renders. A `<link>` in `<head>` is not enough: React 19.1 renders
 * what is in `<head>` after the body.
 */
export function Document({ css, delay }: { css: readonly string[]; delay?: Promise<void> }) {
  for (const href of css) preinit(href, { as: 'style', precedence: 'files' })
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>UmberStyle fixture</title>
        <link rel="icon" href="data:," />
      </head>
      <body>
        <App delay={delay} />
      </body>
    </html>
  )
}
