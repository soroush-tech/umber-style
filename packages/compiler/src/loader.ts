import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

/** What the loader is given in the rule of the bundler. */
export interface LoaderOptions {
  /** The folder that `compileApp` wrote. */
  readonly out: string
  /** Changes with what is in `out`: a bundler that keeps what the loader gave asks again. */
  readonly version: string
}

/** What the loader uses of its context, that of any webpack loader. */
interface LoaderContext {
  readonly resourcePath: string
  getOptions(): LoaderOptions
}

/** The name in the folder of `compileApp` of the code made of the module `file` with the text `source`. */
export function nameOutput(file: string, source: string): string {
  const id = file.replaceAll('\\', '/')
  const hash = createHash('sha256').update(`${id}\n${source}`).digest('hex')
  return `${hash.slice(0, 32)}.txt`
}

/**
 * The loader of a build tool that has no plugins: gives the code that `compileApp` made of the module, when it
 * made one of this very text, else the module as it is.
 */
export default function loadCompiled(this: LoaderContext, source: string): string {
  const file = path.join(this.getOptions().out, nameOutput(this.resourcePath, source))
  return existsSync(file) ? readFileSync(file, 'utf8') : source
}
