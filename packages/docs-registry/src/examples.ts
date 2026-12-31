// The code blocks of a reference page, and whether a test file holds one. See examples.md.

const FENCE = /^```(\w+)( live)?\r?\n([\s\S]*?)^```/gm
const MARKER = /^[ \t]*\/\/ (?:#?(?:end)?region|readme)\b.*$/gm

export interface CodeBlock {
  language: string
  /** Marked `live`: a demo that the site runs. */
  isLive: boolean
  code: string
}

/** The fenced blocks of a page. */
export function readBlocks(page: string): CodeBlock[] {
  return [...page.matchAll(FENCE)].map(([, language, live, code]) => ({
    language: language!,
    isLive: live !== undefined,
    code: code!,
  }))
}

/**
 * Code without what a copy into a page changes: the region markers, the white space and the comma
 * before a closing bracket, which the formatter adds and removes as it wraps a line.
 */
export function normalizeCode(code: string): string {
  return code
    .replace(MARKER, '')
    .replace(/\s+/g, '')
    .replace(/,(?=[)\]}])/g, '')
}
