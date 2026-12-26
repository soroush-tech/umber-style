import './setup'
import { renderToPipeableStream, type PipeableStream } from 'react-dom/server'
import { prerenderToNodeStream } from 'react-dom/static'
import { App } from './App'
import { Document } from './Document'

/** The markup of the page, with every boundary done: its style elements are in front of it. */
export async function prerenderApp(): Promise<string> {
  const { prelude } = await prerenderToNodeStream(<App />)
  let html = ''
  for await (const chunk of prelude) html += String(chunk)
  return html
}

/** The document as a stream, with one boundary that is held back for `delay` ms. */
export function streamApp(
  { script, css }: { script: string; css: readonly string[] },
  delay: number
): PipeableStream {
  const wait = new Promise<void>((resolve) => setTimeout(resolve, delay))
  return renderToPipeableStream(<Document css={css} delay={wait} />, {
    bootstrapScriptContent: `window.cssFiles=${JSON.stringify(css)}`,
    bootstrapModules: [script],
  })
}
