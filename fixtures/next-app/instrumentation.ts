// The default style is configured when the server starts, before any route can read it: the routes under
// /client-reference are the ones that style with it (#376). The import runs `configure`.
export async function register() {
  await import('./app/(client-reference)/setup')
}
