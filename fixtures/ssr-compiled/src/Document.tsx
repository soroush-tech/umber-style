import { App } from './App'

/**
 * The whole document, as React streams it. The CSS files of the build have a precedence, so that React puts
 * them in the order of the page: here in front of the style elements, whose first one comes after.
 */
export function Document({ css, delay }: { css: readonly string[]; delay?: Promise<void> }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>UmberStyle fixture</title>
        <link rel="icon" href="data:," />
        {css.map((href) => (
          <link key={href} rel="stylesheet" href={href} precedence="files" />
        ))}
      </head>
      <body>
        <App delay={delay} />
      </body>
    </html>
  )
}
