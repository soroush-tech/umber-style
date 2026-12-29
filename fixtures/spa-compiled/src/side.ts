/** Where the code runs: a style that depends on it has another base in the build, which runs it in Node. */
export const side = typeof window === 'undefined' ? 'node' : 'browser'
